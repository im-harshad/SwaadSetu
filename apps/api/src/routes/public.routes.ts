import {
  cartPreviewSchema,
  createOrderSchema,
  createReviewSchema,
  createTableSessionSchema,
  requestOtpSchema,
  resolveTableSchema,
  verifyOtpSchema,
} from "@swaadsetu/shared";
import { Router } from "express";
import rateLimit from "express-rate-limit";
import { env } from "../config/env.js";
import { prisma } from "../config/prisma.js";
import {
  extractAccessToken,
  extractTableSessionToken,
  resolveValidTableSession,
  verifyAccessJwt,
} from "../middleware/auth.js";
import { validateBody, validateQuery } from "../middleware/validate.js";
import { createCustomerOrder, validateAndPriceCartItems } from "../services/order.service.js";
import { requestCustomerOtp, verifyCustomerOtp } from "../services/otp.service.js";
import { handleVerifiedPaymentWebhook } from "../services/payment.service.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { generateOpaqueToken, sha256Hex } from "../utils/crypto.js";
import { Errors } from "../utils/errors.js";

const router = Router();

const otpLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: env.NODE_ENV === "test" ? 200 : 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: "RATE_LIMITED",
      message: "Too many OTP requests. Please wait before trying again.",
    },
  },
});

router.get(
  "/public/restaurants/:slug",
  asyncHandler(async (req, res) => {
    const slug = String(req.params.slug);
    const restaurant = await prisma.restaurant.findUnique({
      where: { slug },
      include: {
        settings: true,
      },
    });

    if (!restaurant || restaurant.status !== "ACTIVE") {
      throw Errors.notFound("Restaurant not found or not currently active");
    }

    const reviewAgg = await prisma.review.aggregate({
      where: { restaurantId: restaurant.id },
      _avg: { rating: true },
      _count: { rating: true },
    });

    res.json({
      success: true,
      data: {
        id: restaurant.id,
        name: restaurant.name,
        slug: restaurant.slug,
        description: restaurant.description,
        welcomeMessage: restaurant.welcomeMessage,
        cuisineType: restaurant.cuisineType,
        logoUrl: restaurant.logoUrl,
        coverImageUrl: restaurant.coverImageUrl,
        address: restaurant.address,
        phone: restaurant.phone,
        status: restaurant.status,
        ratingSummary: {
          averageRating: reviewAgg._avg.rating ? Number(reviewAgg._avg.rating.toFixed(1)) : null,
          totalReviews: reviewAgg._count.rating,
        },
        settings: restaurant.settings
          ? {
              timezone: restaurant.settings.timezone,
              currency: restaurant.settings.currency,
              taxRatePercent: Number(restaurant.settings.taxRatePercent),
              taxLabel: restaurant.settings.taxLabel,
              isAcceptingOrders: restaurant.settings.isAcceptingOrders,
              requireOtpForOrders: restaurant.settings.requireOtpForOrders,
              allowCashAtCounter: restaurant.settings.allowCashAtCounter,
              allowOnlinePayment:
                restaurant.settings.allowOnlinePayment && env.ONLINE_PAYMENTS_ENABLED,
              estimatedPrepBaseMins: restaurant.settings.estimatedPrepBaseMins,
              openingHoursText: restaurant.settings.openingHoursText,
            }
          : null,
      },
    });
  }),
);

router.get(
  "/public/restaurants/:slug/menu",
  asyncHandler(async (req, res) => {
    const slug = String(req.params.slug);
    const restaurant = await prisma.restaurant.findUnique({
      where: { slug },
      select: { id: true, name: true, status: true },
    });

    if (!restaurant || restaurant.status !== "ACTIVE") {
      throw Errors.notFound("Restaurant not found");
    }

    const categories = await prisma.menuCategory.findMany({
      where: {
        restaurantId: restaurant.id,
        isArchived: false,
        isActive: true,
      },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      include: {
        items: {
          where: {
            isArchived: false,
          },
          orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
          include: {
            variants: {
              orderBy: [{ sortOrder: "asc" }],
            },
            modifierGroups: {
              orderBy: [{ sortOrder: "asc" }],
              include: {
                options: {
                  orderBy: [{ sortOrder: "asc" }],
                },
              },
            },
          },
        },
      },
    });

    res.json({
      success: true,
      data: {
        restaurantId: restaurant.id,
        categories: categories.map((c) => ({
          id: c.id,
          name: c.name,
          description: c.description,
          sortOrder: c.sortOrder,
          items: c.items.map((item) => ({
            id: item.id,
            categoryId: item.categoryId,
            categoryName: c.name,
            name: item.name,
            description: item.description,
            price: item.price.toFixed(2),
            imageUrl: item.imageUrl,
            dietaryTag: item.dietaryTag,
            isVeg: item.isVeg,
            isAvailable: item.isAvailable,
            isSoldOut: item.isSoldOut,
            isPopular: item.isPopular,
            prepTimeMinutes: item.prepTimeMinutes,
            spiceLevel: item.spiceLevel,
            allergens: item.allergens,
            ingredients: item.ingredients,
            variants: item.variants.map((v) => ({
              id: v.id,
              name: v.name,
              priceDelta: v.priceDelta.toFixed(2),
              isDefault: v.isDefault,
              isAvailable: v.isAvailable,
            })),
            modifierGroups: item.modifierGroups.map((g) => ({
              id: g.id,
              name: g.name,
              isRequired: g.isRequired,
              minSelections: g.minSelections,
              maxSelections: g.maxSelections,
              options: g.options.map((o) => ({
                id: o.id,
                name: o.name,
                priceDelta: o.priceDelta.toFixed(2),
                isAvailable: o.isAvailable,
              })),
            })),
          })),
        })),
      },
    });
  }),
);

router.get(
  "/public/tables/resolve",
  validateQuery(resolveTableSchema),
  asyncHandler(async (req, res) => {
    const slug = String(req.query.slug);
    const token = String(req.query.token);

    const table = await prisma.diningTable.findUnique({
      where: { qrToken: token },
      include: {
        restaurant: {
          select: { id: true, name: true, slug: true, status: true },
        },
      },
    });

    if (
      !table ||
      table.qrRevokedAt !== null ||
      !table.isActive ||
      table.restaurant.slug !== slug ||
      table.restaurant.status !== "ACTIVE"
    ) {
      throw Errors.notFound(
        "This QR code is invalid, revoked, or the table is inactive.",
        "INVALID_QR_TOKEN",
      );
    }

    res.json({
      success: true,
      data: {
        restaurantId: table.restaurant.id,
        restaurantName: table.restaurant.name,
        restaurantSlug: table.restaurant.slug,
        tableId: table.id,
        tableNumber: table.tableNumber,
        tableLabel: table.label,
        capacity: table.capacity,
      },
    });
  }),
);

router.post(
  "/table-sessions",
  validateBody(createTableSessionSchema),
  asyncHandler(async (req, res) => {
    const { restaurantSlug, qrToken, guestCount } = req.body;

    const table = await prisma.diningTable.findUnique({
      where: { qrToken },
      include: {
        restaurant: {
          select: { id: true, name: true, slug: true, status: true },
        },
      },
    });

    if (
      !table ||
      table.qrRevokedAt !== null ||
      !table.isActive ||
      table.restaurant.slug !== restaurantSlug ||
      table.restaurant.status !== "ACTIVE"
    ) {
      throw Errors.badRequest("Invalid or revoked QR code for this table.", "INVALID_QR_TOKEN");
    }

    const rawSessionToken = generateOpaqueToken(32);
    const expiresAt = new Date(Date.now() + env.TABLE_SESSION_TTL_HOURS * 60 * 60 * 1000);

    const session = await prisma.tableSession.create({
      data: {
        restaurantId: table.restaurant.id,
        tableId: table.id,
        sessionTokenHash: sha256Hex(rawSessionToken),
        status: "ACTIVE",
        guestCount: guestCount ?? null,
        expiresAt,
      },
    });

    res.cookie("swaadsetu_table_session", rawSessionToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: env.NODE_ENV === "production",
      maxAge: env.TABLE_SESSION_TTL_HOURS * 60 * 60 * 1000,
      path: "/",
    });

    res.status(201).json({
      success: true,
      data: {
        sessionId: session.id,
        sessionToken: rawSessionToken,
        expiresAt: session.expiresAt.toISOString(),
        restaurantId: table.restaurant.id,
        restaurantSlug: table.restaurant.slug,
        restaurantName: table.restaurant.name,
        tableId: table.id,
        tableNumber: table.tableNumber,
        tableLabel: table.label,
      },
    });
  }),
);

router.get(
  "/table-sessions/:sessionId",
  asyncHandler(async (req, res) => {
    const rawToken = extractTableSessionToken(req);
    if (!rawToken) {
      throw Errors.unauthorized("Table session token required");
    }
    const ctx = await resolveValidTableSession(rawToken);
    if (req.params.sessionId !== "current" && req.params.sessionId !== ctx.id) {
      throw Errors.forbidden("Session mismatch");
    }

    const orders = await prisma.order.findMany({
      where: { tableSessionId: ctx.id, restaurantId: ctx.restaurantId },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        orderNumber: true,
        status: true,
        totalAmount: true,
        createdAt: true,
      },
    });

    res.json({
      success: true,
      data: {
        ...ctx,
        orders: orders.map((o) => ({
          ...o,
          totalAmount: o.totalAmount.toFixed(2),
        })),
      },
    });
  }),
);

router.post(
  "/otp/request",
  otpLimiter,
  validateBody(requestOtpSchema),
  asyncHandler(async (req, res) => {
    const rawSessionToken = extractTableSessionToken(req);
    let tableSessionId: string | null = null;
    if (rawSessionToken) {
      const session = await resolveValidTableSession(rawSessionToken, req.body.restaurantId);
      tableSessionId = session.id;
    }

    const result = await requestCustomerOtp({
      restaurantId: req.body.restaurantId,
      phone: req.body.phone,
      tableSessionId,
    });

    res.json({ success: true, data: result });
  }),
);

router.post(
  "/otp/verify",
  otpLimiter,
  validateBody(verifyOtpSchema),
  asyncHandler(async (req, res) => {
    const result = await verifyCustomerOtp(req.body);
    res.json({ success: true, data: result });
  }),
);

router.post(
  "/cart/preview",
  validateBody(cartPreviewSchema),
  asyncHandler(async (req, res) => {
    const { restaurant, validatedLines, breakdown, estimatedPrepMinutes } =
      await validateAndPriceCartItems(req.body.restaurantId, req.body.items);

    res.json({
      success: true,
      data: {
        currency: restaurant.settings?.currency ?? "INR",
        taxLabel: restaurant.settings?.taxLabel ?? "GST",
        taxRatePercent: breakdown.taxRatePercent,
        subtotal: breakdown.subtotalDecimal,
        discountAmount: breakdown.discountDecimal,
        taxAmount: breakdown.taxAmountDecimal,
        totalAmount: breakdown.totalDecimal,
        estimatedPrepMinutes,
        items: validatedLines.map((l) => ({
          menuItemId: l.menuItemId,
          itemName: l.itemNameSnapshot,
          variantName: l.variantNameSnapshot,
          unitPrice: l.unitPriceSnapshot,
          quantity: l.quantity,
          lineTotal: l.lineTotal,
          modifiers: l.modifiers,
        })),
      },
    });
  }),
);

router.post(
  "/orders",
  validateBody(createOrderSchema),
  asyncHandler(async (req, res) => {
    const rawSessionToken = extractTableSessionToken(req);
    if (!rawSessionToken) {
      throw Errors.unauthorized(
        "Active table session is required to place an order. Please scan your table QR code.",
        "INVALID_TABLE_SESSION",
      );
    }

    const tableSession = await resolveValidTableSession(rawSessionToken, req.body.restaurantId);
    const { order, deduplicated } = await createCustomerOrder({
      input: req.body,
      tableSession,
    });

    res.status(deduplicated ? 200 : 201).json({
      success: true,
      data: {
        deduplicated,
        order,
      },
    });
  }),
);

router.get(
  "/orders/:orderId",
  asyncHandler(async (req, res) => {
    const orderId = String(req.params.orderId);
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        restaurant: {
          select: { id: true, name: true, slug: true, address: true, phone: true },
        },
        table: { select: { tableNumber: true, label: true } },
        items: { include: { modifiers: true } },
        statusHistory: { orderBy: { createdAt: "asc" } },
        payment: true,
        review: true,
      },
    });

    if (!order) {
      throw Errors.notFound("Order not found");
    }

    // Authorize via staff JWT membership OR customer table session ownership
    let authorized = false;
    const accessToken = extractAccessToken(req);
    if (accessToken) {
      try {
        const payload = verifyAccessJwt(accessToken);
        const membership = await prisma.restaurantMember.findUnique({
          where: {
            restaurantId_userId: {
              restaurantId: order.restaurantId,
              userId: payload.sub,
            },
          },
        });
        if (membership && membership.isActive) {
          authorized = true;
        }
      } catch {
        // Fallback to table session check
      }
    }

    if (!authorized) {
      const rawSessionToken = extractTableSessionToken(req);
      if (rawSessionToken) {
        const session = await resolveValidTableSession(rawSessionToken, order.restaurantId);
        if (
          order.tableSessionId === session.id ||
          (order.tableId === session.tableId && order.restaurantId === session.restaurantId)
        ) {
          authorized = true;
        }
      }
    }

    if (!authorized) {
      throw Errors.forbidden("You do not have access to view this order");
    }

    res.json({ success: true, data: order });
  }),
);

router.post(
  "/orders/:orderId/review",
  validateBody(createReviewSchema),
  asyncHandler(async (req, res) => {
    const orderId = String(req.params.orderId);
    const rawSessionToken = extractTableSessionToken(req);
    if (!rawSessionToken) {
      throw Errors.unauthorized("Valid table session required to submit feedback");
    }

    const session = await resolveValidTableSession(rawSessionToken);
    const order = await prisma.order.findFirst({
      where: {
        id: orderId,
        restaurantId: session.restaurantId,
      },
      include: { review: true },
    });

    if (!order) {
      throw Errors.notFound("Order not found");
    }

    if (order.tableSessionId !== session.id && order.tableId !== session.tableId) {
      throw Errors.forbidden("You can only review orders from your table session");
    }

    if (order.status !== "SERVED") {
      throw Errors.badRequest(
        "Feedback can be submitted after your order has been served.",
        "ORDER_NOT_ELIGIBLE_FOR_REVIEW",
      );
    }

    if (order.review) {
      throw Errors.conflict("Feedback has already been submitted for this order.", "REVIEW_EXISTS");
    }

    const review = await prisma.review.create({
      data: {
        restaurantId: order.restaurantId,
        orderId: order.id,
        rating: req.body.rating,
        comment: req.body.comment ?? null,
        customerName: order.customerName,
      },
    });

    res.status(201).json({ success: true, data: review });
  }),
);

router.post(
  "/payments/webhook",
  asyncHandler(async (req, res) => {
    const signature = String(req.headers["x-payment-signature"] ?? "");
    const rawBody = typeof req.body === "string" ? req.body : JSON.stringify(req.body ?? {});
    const payload = typeof req.body === "object" && req.body ? req.body : {};

    const updated = await handleVerifiedPaymentWebhook({
      rawBody,
      signature,
      payload: {
        providerOrderId: String(payload.providerOrderId ?? ""),
        providerPaymentId: String(payload.providerPaymentId ?? ""),
        status: payload.status === "PAID" ? "PAID" : "FAILED",
      },
    });

    res.json({ success: true, data: updated });
  }),
);

export default router;
