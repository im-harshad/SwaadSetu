import { adminUpdateRestaurantStatusSchema } from "@swaadsetu/shared";
import { Router } from "express";
import { prisma } from "../config/prisma.js";
import { authenticateUser, requirePlatformRole } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";
import { recordAuditLog } from "../services/audit.service.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { Errors } from "../utils/errors.js";

const router = Router();

router.use(authenticateUser, requirePlatformRole("SUPER_ADMIN"));

router.get(
  "/analytics",
  asyncHandler(async (_req, res) => {
    const [
      totalRestaurants,
      activeRestaurants,
      pendingRestaurants,
      suspendedRestaurants,
      totalOrders,
      revenueAgg,
    ] = await Promise.all([
      prisma.restaurant.count(),
      prisma.restaurant.count({ where: { status: "ACTIVE" } }),
      prisma.restaurant.count({ where: { status: "PENDING" } }),
      prisma.restaurant.count({ where: { status: "SUSPENDED" } }),
      prisma.order.count(),
      prisma.order.aggregate({
        where: { status: { notIn: ["REJECTED", "CANCELLED"] } },
        _sum: { totalAmount: true },
      }),
    ]);

    res.json({
      success: true,
      data: {
        totalRestaurants,
        activeRestaurants,
        pendingRestaurants,
        suspendedRestaurants,
        totalOrders,
        platformGrossOrderVolume: Number((revenueAgg._sum.totalAmount ?? 0).toString()),
      },
    });
  }),
);

router.get(
  "/restaurants",
  asyncHandler(async (_req, res) => {
    const restaurants = await prisma.restaurant.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        settings: { select: { currency: true, timezone: true, taxRatePercent: true } },
        members: {
          where: { role: "OWNER" },
          include: {
            user: { select: { id: true, name: true, email: true } },
          },
        },
        _count: {
          select: { tables: true, menuItems: true, orders: true },
        },
      },
    });
    res.json({ success: true, data: restaurants });
  }),
);

router.post(
  "/restaurants/:restaurantId/approve",
  asyncHandler(async (req, res) => {
    const restaurantId = String(req.params.restaurantId);
    const existing = await prisma.restaurant.findUnique({ where: { id: restaurantId } });
    if (!existing) throw Errors.notFound("Restaurant not found");

    const updated = await prisma.restaurant.update({
      where: { id: restaurantId },
      data: {
        status: "ACTIVE",
        suspensionReason: null,
        onboardingPaymentStatus: "VERIFIED",
        onboardingPaidAt: existing.onboardingPaidAt ?? new Date(),
      },
    });

    await recordAuditLog({
      restaurantId,
      actorUserId: req.authUser!.id,
      actorRole: "SUPER_ADMIN",
      action: "PLATFORM_RESTAURANT_APPROVED",
      targetType: "Restaurant",
      targetId: restaurantId,
      details: {
        planName: existing.planName,
        onboardingPaymentRef: existing.onboardingPaymentRef,
      },
      ipAddress: req.ip,
    });

    res.json({ success: true, data: updated });
  }),
);

router.post(
  "/restaurants/:restaurantId/suspend",
  validateBody(adminUpdateRestaurantStatusSchema.pick({ reason: true })),
  asyncHandler(async (req, res) => {
    const restaurantId = String(req.params.restaurantId);
    const existing = await prisma.restaurant.findUnique({ where: { id: restaurantId } });
    if (!existing) throw Errors.notFound("Restaurant not found");

    const updated = await prisma.restaurant.update({
      where: { id: restaurantId },
      data: {
        status: "SUSPENDED",
        suspensionReason: req.body.reason ?? "Suspended by platform administrator",
      },
    });

    await recordAuditLog({
      restaurantId,
      actorUserId: req.authUser!.id,
      actorRole: "SUPER_ADMIN",
      action: "PLATFORM_RESTAURANT_SUSPENDED",
      targetType: "Restaurant",
      targetId: restaurantId,
      details: { reason: updated.suspensionReason },
      ipAddress: req.ip,
    });

    res.json({ success: true, data: updated });
  }),
);

router.get(
  "/audit-logs",
  asyncHandler(async (_req, res) => {
    const logs = await prisma.auditLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        actorUser: { select: { name: true, email: true } },
        restaurant: { select: { name: true, slug: true } },
      },
    });
    res.json({ success: true, data: logs });
  }),
);

export default router;
