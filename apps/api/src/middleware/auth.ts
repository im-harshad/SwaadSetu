import type { NextFunction, Request, RequestHandler, Response } from "express";
import type { PlatformRole, RestaurantRole } from "@swaadsetu/shared";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { prisma } from "../config/prisma.js";
import { sha256Hex } from "../utils/crypto.js";
import { Errors } from "../utils/errors.js";

export interface AuthenticatedUser {
  id: string;
  email: string;
  name: string;
  platformRole: PlatformRole;
}

export interface RestaurantAccessContext {
  restaurantId: string;
  role: RestaurantRole;
  restaurantStatus: "PENDING" | "ACTIVE" | "SUSPENDED";
}

export interface TableSessionContext {
  id: string;
  restaurantId: string;
  tableId: string;
  tableNumber: string;
  tableLabel: string;
}

declare global {
  namespace Express {
    interface Request {
      authUser?: AuthenticatedUser;
      restaurantAccess?: RestaurantAccessContext;
      tableSession?: TableSessionContext;
    }
  }
}

interface AccessTokenPayload {
  sub: string;
  email: string;
  name: string;
  platformRole: PlatformRole;
  type: "access";
}

export function extractAccessToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    return authHeader.slice(7).trim();
  }
  const cookieToken = req.cookies?.swaadsetu_access;
  if (typeof cookieToken === "string" && cookieToken.length > 0) {
    return cookieToken;
  }
  return null;
}

export function verifyAccessJwt(token: string): AccessTokenPayload {
  const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET) as AccessTokenPayload;
  if (!decoded || decoded.type !== "access" || !decoded.sub) {
    throw Errors.unauthorized("Invalid access token");
  }
  return decoded;
}

export const authenticateUser: RequestHandler = async (req, _res, next) => {
  try {
    const token = extractAccessToken(req);
    if (!token) {
      throw Errors.unauthorized("Authentication required");
    }

    const payload = verifyAccessJwt(token);
    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        email: true,
        name: true,
        platformRole: true,
        isActive: true,
      },
    });

    if (!user || !user.isActive) {
      throw Errors.unauthorized("User account is inactive or does not exist");
    }

    req.authUser = {
      id: user.id,
      email: user.email,
      name: user.name,
      platformRole: user.platformRole,
    };
    next();
  } catch (err) {
    if (err instanceof jwt.JsonWebTokenError || err instanceof jwt.TokenExpiredError) {
      next(Errors.unauthorized("Invalid or expired session token"));
      return;
    }
    next(err);
  }
};

export function requirePlatformRole(...roles: PlatformRole[]): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.authUser) {
      next(Errors.unauthorized());
      return;
    }
    if (!roles.includes(req.authUser.platformRole)) {
      next(Errors.forbidden("Insufficient platform permissions"));
      return;
    }
    next();
  };
}

/**
 * Enforces strict tenant isolation and restaurant role checks.
 * Always resolves restaurantId from route params (`restaurantId`) or fallback selector.
 */
export function requireRestaurantRole(
  allowedRoles: readonly RestaurantRole[],
  options: { allowSuspended?: boolean; allowPending?: boolean; paramName?: string } = {},
): RequestHandler {
  const paramName = options.paramName ?? "restaurantId";

  return async (req: Request, _res: Response, next: NextFunction) => {
    try {
      if (!req.authUser) {
        throw Errors.unauthorized();
      }

      const restaurantId = req.params[paramName];
      if (!restaurantId || typeof restaurantId !== "string") {
        throw Errors.badRequest("Restaurant identifier is required");
      }

      const membership = await prisma.restaurantMember.findUnique({
        where: {
          restaurantId_userId: {
            restaurantId,
            userId: req.authUser.id,
          },
        },
        include: {
          restaurant: {
            select: {
              id: true,
              status: true,
            },
          },
        },
      });

      if (!membership || !membership.isActive) {
        throw Errors.forbidden("You do not belong to this restaurant");
      }

      if (!allowedRoles.includes(membership.role)) {
        throw Errors.forbidden("Your restaurant role does not allow this action");
      }

      if (!options.allowSuspended && membership.restaurant.status === "SUSPENDED") {
        throw Errors.forbidden(
          "This restaurant account is currently suspended",
          "RESTAURANT_SUSPENDED",
        );
      }

      if (!options.allowPending && membership.restaurant.status === "PENDING") {
        throw Errors.forbidden(
          "This restaurant is pending payment verification and Super Admin approval.",
          "RESTAURANT_PENDING_APPROVAL",
        );
      }

      req.restaurantAccess = {
        restaurantId: membership.restaurantId,
        role: membership.role,
        restaurantStatus: membership.restaurant.status,
      };
      next();
    } catch (err) {
      next(err);
    }
  };
}

export function extractTableSessionToken(req: Request): string | null {
  const headerToken = req.headers["x-table-session"];
  if (typeof headerToken === "string" && headerToken.trim().length > 0) {
    return headerToken.trim();
  }
  if (req.body && typeof req.body === "object" && "tableSessionToken" in req.body) {
    const bodyToken = (req.body as { tableSessionToken?: unknown }).tableSessionToken;
    if (typeof bodyToken === "string" && bodyToken.trim().length > 0) {
      return bodyToken.trim();
    }
  }
  const cookieToken = req.cookies?.swaadsetu_table_session;
  if (typeof cookieToken === "string" && cookieToken.length > 0) {
    return cookieToken;
  }
  return null;
}

export async function resolveValidTableSession(
  rawToken: string,
  expectedRestaurantId?: string,
): Promise<TableSessionContext> {
  const tokenHash = sha256Hex(rawToken);
  const session = await prisma.tableSession.findUnique({
    where: { sessionTokenHash: tokenHash },
    include: {
      table: {
        select: {
          id: true,
          tableNumber: true,
          label: true,
          isActive: true,
        },
      },
      restaurant: {
        select: {
          id: true,
          status: true,
        },
      },
    },
  });

  if (!session) {
    throw Errors.unauthorized(
      "Invalid table session. Please scan the table QR code again.",
      "INVALID_TABLE_SESSION",
    );
  }

  if (expectedRestaurantId && session.restaurantId !== expectedRestaurantId) {
    throw Errors.forbidden("Table session does not belong to this restaurant");
  }

  if (session.restaurant.status !== "ACTIVE") {
    throw Errors.forbidden("Restaurant is not currently active");
  }

  if (!session.table.isActive) {
    throw Errors.forbidden("This dining table is currently inactive");
  }

  if (session.status !== "ACTIVE" || session.expiresAt.getTime() <= Date.now()) {
    if (session.status === "ACTIVE") {
      await prisma.tableSession.update({
        where: { id: session.id },
        data: { status: "EXPIRED" },
      });
    }
    throw Errors.unauthorized(
      "Your table session has expired. Please rescan the QR code.",
      "TABLE_SESSION_EXPIRED",
    );
  }

  // Refresh activity timestamp without blocking unnecessarily
  await prisma.tableSession.update({
    where: { id: session.id },
    data: { lastActivityAt: new Date() },
  });

  return {
    id: session.id,
    restaurantId: session.restaurantId,
    tableId: session.tableId,
    tableNumber: session.table.tableNumber,
    tableLabel: session.table.label,
  };
}
