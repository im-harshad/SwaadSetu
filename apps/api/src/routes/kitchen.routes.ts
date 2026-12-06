import { Router } from "express";
import { prisma } from "../config/prisma.js";
import { authenticateUser, requireRestaurantRole } from "../middleware/auth.js";
import { transitionOrderStatus } from "../services/order.service.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const router = Router();

router.use(authenticateUser);

router.get(
  "/:restaurantId/orders",
  requireRestaurantRole(["KITCHEN", "OWNER", "MANAGER"]),
  asyncHandler(async (req, res) => {
    const restaurantId = req.restaurantAccess!.restaurantId;
    const orders = await prisma.order.findMany({
      where: {
        restaurantId,
        status: { in: ["CONFIRMED", "PREPARING", "READY"] },
      },
      orderBy: [{ confirmedAt: "asc" }, { createdAt: "asc" }],
      include: {
        table: { select: { tableNumber: true, label: true } },
        items: { include: { modifiers: true } },
        statusHistory: { orderBy: { createdAt: "asc" } },
      },
    });

    res.json({ success: true, data: orders });
  }),
);

router.post(
  "/:restaurantId/orders/:orderId/start",
  requireRestaurantRole(["KITCHEN", "OWNER", "MANAGER"]),
  asyncHandler(async (req, res) => {
    const updated = await transitionOrderStatus({
      restaurantId: req.restaurantAccess!.restaurantId,
      orderId: String(req.params.orderId),
      targetStatus: "PREPARING",
      actorUserId: req.authUser!.id,
      actorRole: req.restaurantAccess!.role,
      reason: "Kitchen started preparation",
    });

    res.json({ success: true, data: updated });
  }),
);

router.post(
  "/:restaurantId/orders/:orderId/ready",
  requireRestaurantRole(["KITCHEN", "OWNER", "MANAGER"]),
  asyncHandler(async (req, res) => {
    const updated = await transitionOrderStatus({
      restaurantId: req.restaurantAccess!.restaurantId,
      orderId: String(req.params.orderId),
      targetStatus: "READY",
      actorUserId: req.authUser!.id,
      actorRole: req.restaurantAccess!.role,
      reason: "Kitchen marked order ready to serve",
    });

    res.json({ success: true, data: updated });
  }),
);

export default router;
