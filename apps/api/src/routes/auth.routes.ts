import {
  loginSchema,
  registerSchema,
  SUBSCRIPTION_PLANS,
  type SubscriptionPlanId,
} from "@swaadsetu/shared";
import { Router } from "express";
import rateLimit from "express-rate-limit";
import jwt, { type SignOptions } from "jsonwebtoken";
import { env } from "../config/env.js";
import { prisma } from "../config/prisma.js";
import { authenticateUser } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";
import { recordAuditLog } from "../services/audit.service.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { generateOpaqueToken, hashPassword, sha256Hex, verifyPassword } from "../utils/crypto.js";
import { Errors } from "../utils/errors.js";

const router = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: env.NODE_ENV === "test" ? 500 : 40,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: "RATE_LIMITED",
      message: "Too many authentication attempts. Try again shortly.",
    },
  },
});

function signAccessToken(user: {
  id: string;
  email: string;
  name: string;
  platformRole: "USER" | "SUPER_ADMIN";
}): string {
  const opts: SignOptions = { expiresIn: env.ACCESS_TOKEN_TTL as SignOptions["expiresIn"] };
  return jwt.sign(
    {
      sub: user.id,
      email: user.email,
      name: user.name,
      platformRole: user.platformRole,
      type: "access",
    },
    env.JWT_ACCESS_SECRET,
    opts,
  );
}

function setAuthCookies(
  res: import("express").Response,
  accessToken: string,
  refreshToken: string,
): void {
  const isProd = env.NODE_ENV === "production";
  res.cookie("swaadsetu_access", accessToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: isProd,
    maxAge: 15 * 60 * 1000,
    path: "/",
  });
  res.cookie("swaadsetu_refresh", refreshToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: isProd,
    maxAge: env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000,
    path: "/api/v1/auth",
  });
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

router.post(
  "/register",
  authLimiter,
  validateBody(registerSchema),
  asyncHandler(async (req, res) => {
    const { name, email, phone, password, restaurantName, planId } = req.body;
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw Errors.conflict("An account with this email already exists.", "EMAIL_TAKEN");
    }

    const passwordHash = await hashPassword(password);
    const selectedPlan =
      SUBSCRIPTION_PLANS[(planId as SubscriptionPlanId) ?? "STARTER"] ?? SUBSCRIPTION_PLANS.STARTER;

    const created = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          name,
          email,
          phone: phone ?? null,
          passwordHash,
          platformRole: "USER",
        },
        select: {
          id: true,
          email: true,
          name: true,
          phone: true,
          platformRole: true,
        },
      });

      let restaurant: {
        id: string;
        name: string;
        slug: string;
        status: string;
        planName: string;
        onboardingFeeAmount: unknown;
        onboardingPaymentStatus: string;
      } | null = null;
      if (restaurantName) {
        const baseSlug = slugify(restaurantName) || "restaurant";
        const slugCheck = await tx.restaurant.findUnique({ where: { slug: baseSlug } });
        const finalSlug = slugCheck
          ? `${baseSlug}-${Math.floor(1000 + Math.random() * 9000)}`
          : baseSlug;

        const r = await tx.restaurant.create({
          data: {
            name: restaurantName,
            slug: finalSlug,
            status: "PENDING",
            planName: selectedPlan.name,
            onboardingFeeAmount: selectedPlan.feeInr.toFixed(2),
            onboardingPaymentStatus: "UNPAID",
            email,
            phone: phone ?? null,
            welcomeMessage: `Welcome to ${restaurantName}! Scan, explore and order directly from your table.`,
            settings: {
              create: {
                timezone: "Asia/Kolkata",
                currency: "INR",
                taxRatePercent: "5.00",
                taxLabel: "GST",
              },
            },
            members: {
              create: {
                userId: user.id,
                role: "OWNER",
                isActive: true,
              },
            },
          },
          select: {
            id: true,
            name: true,
            slug: true,
            status: true,
            planName: true,
            onboardingFeeAmount: true,
            onboardingPaymentStatus: true,
          },
        });
        restaurant = r;
      }

      return { user, restaurant };
    });

    const rawRefresh = generateOpaqueToken(40);
    await prisma.refreshToken.create({
      data: {
        userId: created.user.id,
        tokenHash: sha256Hex(rawRefresh),
        expiresAt: new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000),
        userAgent: req.headers["user-agent"]?.slice(0, 250) ?? null,
        ipAddress: req.ip ?? null,
      },
    });

    const accessToken = signAccessToken(created.user);
    setAuthCookies(res, accessToken, rawRefresh);

    await recordAuditLog({
      restaurantId: created.restaurant?.id ?? null,
      actorUserId: created.user.id,
      actorRole: "USER",
      action: "USER_REGISTERED",
      targetType: "User",
      targetId: created.user.id,
      ipAddress: req.ip,
    });

    res.status(201).json({
      success: true,
      data: {
        user: created.user,
        restaurant: created.restaurant,
        accessToken,
      },
    });
  }),
);

router.post(
  "/login",
  authLimiter,
  validateBody(loginSchema),
  asyncHandler(async (req, res) => {
    const { email, password } = req.body;
    const user = await prisma.user.findUnique({
      where: { email },
      include: {
        memberships: {
          where: { isActive: true },
          include: {
            restaurant: {
              select: { id: true, name: true, slug: true, status: true },
            },
          },
        },
      },
    });

    if (!user || !user.isActive) {
      throw Errors.unauthorized("Invalid email or password", "INVALID_CREDENTIALS");
    }

    const valid = await verifyPassword(user.passwordHash, password);
    if (!valid) {
      throw Errors.unauthorized("Invalid email or password", "INVALID_CREDENTIALS");
    }

    const rawRefresh = generateOpaqueToken(40);
    await prisma.$transaction([
      prisma.user.update({
        where: { id: user.id },
        data: { lastLoginAt: new Date() },
      }),
      prisma.refreshToken.create({
        data: {
          userId: user.id,
          tokenHash: sha256Hex(rawRefresh),
          expiresAt: new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000),
          userAgent: req.headers["user-agent"]?.slice(0, 250) ?? null,
          ipAddress: req.ip ?? null,
        },
      }),
    ]);

    const accessToken = signAccessToken(user);
    setAuthCookies(res, accessToken, rawRefresh);

    res.json({
      success: true,
      data: {
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          phone: user.phone,
          platformRole: user.platformRole,
        },
        memberships: user.memberships.map((m) => ({
          id: m.id,
          role: m.role,
          restaurant: m.restaurant,
        })),
        accessToken,
      },
    });
  }),
);

router.post(
  "/refresh",
  asyncHandler(async (req, res) => {
    const rawRefresh =
      (typeof req.cookies?.swaadsetu_refresh === "string" && req.cookies.swaadsetu_refresh) ||
      (typeof req.body?.refreshToken === "string" && req.body.refreshToken) ||
      "";

    if (!rawRefresh) {
      throw Errors.unauthorized("Refresh token is missing");
    }

    const tokenHash = sha256Hex(rawRefresh);
    const existing = await prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            name: true,
            platformRole: true,
            isActive: true,
          },
        },
      },
    });

    if (!existing || !existing.user.isActive) {
      throw Errors.unauthorized("Invalid refresh session");
    }

    // Reuse detection: if token was already revoked, revoke all active refresh tokens for user
    if (existing.revokedAt) {
      await prisma.refreshToken.updateMany({
        where: { userId: existing.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      throw Errors.unauthorized("Refresh token reuse detected; please log in again");
    }

    if (existing.expiresAt.getTime() <= Date.now()) {
      throw Errors.unauthorized("Refresh session expired; please log in again");
    }

    const nextRawRefresh = generateOpaqueToken(40);
    await prisma.$transaction(async (tx) => {
      const nextToken = await tx.refreshToken.create({
        data: {
          userId: existing.userId,
          tokenHash: sha256Hex(nextRawRefresh),
          expiresAt: new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000),
          userAgent: req.headers["user-agent"]?.slice(0, 250) ?? null,
          ipAddress: req.ip ?? null,
        },
      });
      await tx.refreshToken.update({
        where: { id: existing.id },
        data: { revokedAt: new Date(), replacedByTokenId: nextToken.id },
      });
    });

    const accessToken = signAccessToken(existing.user);
    setAuthCookies(res, accessToken, nextRawRefresh);

    res.json({
      success: true,
      data: { accessToken },
    });
  }),
);

router.post(
  "/logout",
  asyncHandler(async (req, res) => {
    const rawRefresh = req.cookies?.swaadsetu_refresh;
    if (typeof rawRefresh === "string" && rawRefresh.length > 0) {
      await prisma.refreshToken.updateMany({
        where: { tokenHash: sha256Hex(rawRefresh), revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }

    res.clearCookie("swaadsetu_access", { path: "/" });
    res.clearCookie("swaadsetu_refresh", { path: "/api/v1/auth" });

    res.json({ success: true, data: { loggedOut: true } });
  }),
);

router.get(
  "/me",
  authenticateUser,
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findUnique({
      where: { id: req.authUser!.id },
      select: {
        id: true,
        email: true,
        name: true,
        phone: true,
        platformRole: true,
        lastLoginAt: true,
        memberships: {
          where: { isActive: true },
          include: {
            restaurant: {
              select: {
                id: true,
                name: true,
                slug: true,
                status: true,
                logoUrl: true,
                planName: true,
                onboardingFeeAmount: true,
                onboardingPaymentStatus: true,
                onboardingPaymentRef: true,
              },
            },
          },
        },
      },
    });

    if (!user) {
      throw Errors.unauthorized();
    }

    res.json({
      success: true,
      data: {
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          phone: user.phone,
          platformRole: user.platformRole,
          lastLoginAt: user.lastLoginAt,
        },
        memberships: user.memberships.map((m) => ({
          id: m.id,
          role: m.role,
          restaurant: m.restaurant,
        })),
      },
    });
  }),
);

export default router;
