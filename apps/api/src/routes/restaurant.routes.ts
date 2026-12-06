import fs from "node:fs";
import path from "node:path";
import {
  cancelOrderSchema,
  createCategorySchema,
  createMenuItemSchema,
  createRestaurantSchema,
  createTableSchema,
  inviteStaffSchema,
  recordCashPaymentSchema,
  rejectOrderSchema,
  reorderCategoriesSchema,
  SUBSCRIPTION_PLANS,
  submitOnboardingPaymentSchema,
  type SubscriptionPlanId,
  updateCategorySchema,
  updateMenuItemSchema,
  updateRestaurantSchema,
  updateRestaurantSettingsSchema,
  updateStaffMemberSchema,
  updateTableSchema,
} from "@swaadsetu/shared";
import { Router } from "express";
import multer from "multer";
import QRCode from "qrcode";
import { env } from "../config/env.js";
import { prisma } from "../config/prisma.js";
import { authenticateUser, requireRestaurantRole } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";
import { recordAuditLog } from "../services/audit.service.js";
import { transitionOrderStatus } from "../services/order.service.js";
import { recordCashCounterPayment } from "../services/payment.service.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { generateOpaqueToken, hashPassword } from "../utils/crypto.js";
import { Errors } from "../utils/errors.js";

const router = Router();

const uploadDir = path.resolve(env.UPLOAD_DIR, "menu");
fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const safeExt = [".png", ".jpg", ".jpeg", ".webp"].includes(ext) ? ext : ".png";
    cb(null, `${Date.now()}-${generateOpaqueToken(8)}${safeExt}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: env.MAX_UPLOAD_SIZE_MB * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = ["image/png", "image/jpeg", "image/webp"];
    if (!allowed.includes(file.mimetype)) {
      cb(new Error("Only PNG, JPEG, and WebP images are allowed"));
      return;
    }
    cb(null, true);
  },
});

router.use(authenticateUser);

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

router.post(
  "/",
  validateBody(createRestaurantSchema),
  asyncHandler(async (req, res) => {
    const data = req.body;
    const baseSlug = data.slug ?? (slugify(data.name) || "restaurant");
    const slugExists = await prisma.restaurant.findUnique({ where: { slug: baseSlug } });
    if (slugExists && data.slug) {
      throw Errors.conflict("Restaurant slug is already taken", "SLUG_TAKEN");
    }
    const finalSlug = slugExists
      ? `${baseSlug}-${Math.floor(1000 + Math.random() * 9000)}`
      : baseSlug;

    const created = await prisma.restaurant.create({
      data: {
        name: data.name,
        slug: finalSlug,
        description: data.description ?? null,
        welcomeMessage:
          data.welcomeMessage ?? `Welcome to ${data.name}! Explore our fresh menu from your table.`,
        cuisineType: data.cuisineType ?? null,
        address: data.address ?? null,
        phone: data.phone ?? null,
        email: data.email ?? req.authUser!.email,
        status: "PENDING",
        settings: {
          create: {
            timezone: data.timezone,
            currency: data.currency,
            taxRatePercent: data.taxRatePercent.toFixed(2),
            taxLabel: "GST",
          },
        },
        members: {
          create: {
            userId: req.authUser!.id,
            role: "OWNER",
            isActive: true,
          },
        },
      },
      include: { settings: true },
    });

    await recordAuditLog({
      restaurantId: created.id,
      actorUserId: req.authUser!.id,
      actorRole: "OWNER",
      action: "RESTAURANT_CREATED",
      targetType: "Restaurant",
      targetId: created.id,
      ipAddress: req.ip,
    });

    res.status(201).json({ success: true, data: created });
  }),
);

router.get(
  "/:restaurantId",
  requireRestaurantRole(["OWNER", "MANAGER", "STAFF", "KITCHEN"], {
    allowSuspended: true,
    allowPending: true,
  }),
  asyncHandler(async (req, res) => {
    const restaurant = await prisma.restaurant.findUnique({
      where: { id: req.restaurantAccess!.restaurantId },
      include: { settings: true },
    });
    res.json({ success: true, data: restaurant });
  }),
);

router.post(
  "/:restaurantId/onboarding-payment",
  requireRestaurantRole(["OWNER"], { allowPending: true }),
  validateBody(submitOnboardingPaymentSchema),
  asyncHandler(async (req, res) => {
    const restaurantId = req.restaurantAccess!.restaurantId;
    const plan = SUBSCRIPTION_PLANS[req.body.planId as SubscriptionPlanId];

    const updated = await prisma.restaurant.update({
      where: { id: restaurantId },
      data: {
        planName: plan.name,
        onboardingFeeAmount: plan.feeInr.toFixed(2),
        onboardingPaymentStatus: "SUBMITTED",
        onboardingPaymentRef: req.body.paymentReference,
        onboardingPaymentNotes: req.body.paymentNotes ?? null,
        onboardingPaidAt: new Date(),
      },
      include: { settings: true },
    });

    await recordAuditLog({
      restaurantId,
      actorUserId: req.authUser!.id,
      actorRole: "OWNER",
      action: "ONBOARDING_PAYMENT_SUBMITTED",
      targetType: "Restaurant",
      targetId: restaurantId,
      details: {
        planName: plan.name,
        feeInr: plan.feeInr,
        paymentReference: req.body.paymentReference,
      },
      ipAddress: req.ip,
    });

    res.json({ success: true, data: updated });
  }),
);

router.patch(
  "/:restaurantId",
  requireRestaurantRole(["OWNER", "MANAGER"]),
  validateBody(updateRestaurantSchema),
  asyncHandler(async (req, res) => {
    const restaurantId = req.restaurantAccess!.restaurantId;
    const updated = await prisma.restaurant.update({
      where: { id: restaurantId },
      data: {
        name: req.body.name,
        description: req.body.description,
        welcomeMessage: req.body.welcomeMessage,
        cuisineType: req.body.cuisineType,
        address: req.body.address,
        phone: req.body.phone,
        email: req.body.email,
      },
      include: { settings: true },
    });
    res.json({ success: true, data: updated });
  }),
);

router.get(
  "/:restaurantId/settings",
  requireRestaurantRole(["OWNER", "MANAGER", "STAFF"]),
  asyncHandler(async (req, res) => {
    const settings = await prisma.restaurantSettings.findUnique({
      where: { restaurantId: req.restaurantAccess!.restaurantId },
    });
    res.json({ success: true, data: settings });
  }),
);

router.patch(
  "/:restaurantId/settings",
  requireRestaurantRole(["OWNER", "MANAGER"]),
  validateBody(updateRestaurantSettingsSchema),
  asyncHandler(async (req, res) => {
    const restaurantId = req.restaurantAccess!.restaurantId;
    const body = req.body;
    const settings = await prisma.restaurantSettings.upsert({
      where: { restaurantId },
      create: {
        restaurantId,
        timezone: body.timezone ?? "Asia/Kolkata",
        currency: body.currency ?? "INR",
        taxRatePercent: body.taxRatePercent !== undefined ? body.taxRatePercent.toFixed(2) : "5.00",
        taxLabel: body.taxLabel ?? "GST",
        isAcceptingOrders: body.isAcceptingOrders ?? true,
        requireOtpForOrders: body.requireOtpForOrders ?? true,
        allowCashAtCounter: body.allowCashAtCounter ?? true,
        allowOnlinePayment: body.allowOnlinePayment ?? false,
        estimatedPrepBaseMins: body.estimatedPrepBaseMins ?? 15,
        openingHoursText: body.openingHoursText ?? null,
      },
      update: {
        ...(body.timezone !== undefined ? { timezone: body.timezone } : {}),
        ...(body.currency !== undefined ? { currency: body.currency } : {}),
        ...(body.taxRatePercent !== undefined
          ? { taxRatePercent: body.taxRatePercent.toFixed(2) }
          : {}),
        ...(body.taxLabel !== undefined ? { taxLabel: body.taxLabel } : {}),
        ...(body.isAcceptingOrders !== undefined
          ? { isAcceptingOrders: body.isAcceptingOrders }
          : {}),
        ...(body.requireOtpForOrders !== undefined
          ? { requireOtpForOrders: body.requireOtpForOrders }
          : {}),
        ...(body.allowCashAtCounter !== undefined
          ? { allowCashAtCounter: body.allowCashAtCounter }
          : {}),
        ...(body.allowOnlinePayment !== undefined
          ? { allowOnlinePayment: body.allowOnlinePayment }
          : {}),
        ...(body.estimatedPrepBaseMins !== undefined
          ? { estimatedPrepBaseMins: body.estimatedPrepBaseMins }
          : {}),
        ...(body.openingHoursText !== undefined ? { openingHoursText: body.openingHoursText } : {}),
      },
    });

    await recordAuditLog({
      restaurantId,
      actorUserId: req.authUser!.id,
      actorRole: req.restaurantAccess!.role,
      action: "SETTINGS_UPDATED",
      targetType: "RestaurantSettings",
      targetId: settings.id,
      ipAddress: req.ip,
    });

    res.json({ success: true, data: settings });
  }),
);

// ---------------- Menu Categories ----------------

router.get(
  "/:restaurantId/categories",
  requireRestaurantRole(["OWNER", "MANAGER", "STAFF", "KITCHEN"]),
  asyncHandler(async (req, res) => {
    const categories = await prisma.menuCategory.findMany({
      where: { restaurantId: req.restaurantAccess!.restaurantId, isArchived: false },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      include: { _count: { select: { items: { where: { isArchived: false } } } } },
    });
    res.json({ success: true, data: categories });
  }),
);

router.post(
  "/:restaurantId/categories",
  requireRestaurantRole(["OWNER", "MANAGER"]),
  validateBody(createCategorySchema),
  asyncHandler(async (req, res) => {
    const category = await prisma.menuCategory.create({
      data: {
        restaurantId: req.restaurantAccess!.restaurantId,
        name: req.body.name,
        description: req.body.description ?? null,
        sortOrder: req.body.sortOrder,
        isActive: req.body.isActive,
      },
    });
    res.status(201).json({ success: true, data: category });
  }),
);

router.patch(
  "/:restaurantId/categories/:categoryId",
  requireRestaurantRole(["OWNER", "MANAGER"]),
  validateBody(updateCategorySchema),
  asyncHandler(async (req, res) => {
    const restaurantId = req.restaurantAccess!.restaurantId;
    const existing = await prisma.menuCategory.findFirst({
      where: { id: String(req.params.categoryId), restaurantId, isArchived: false },
    });
    if (!existing) throw Errors.notFound("Category not found in this restaurant");

    const updated = await prisma.menuCategory.update({
      where: { id: existing.id },
      data: req.body,
    });
    res.json({ success: true, data: updated });
  }),
);

router.delete(
  "/:restaurantId/categories/:categoryId",
  requireRestaurantRole(["OWNER", "MANAGER"]),
  asyncHandler(async (req, res) => {
    const restaurantId = req.restaurantAccess!.restaurantId;
    const existing = await prisma.menuCategory.findFirst({
      where: { id: String(req.params.categoryId), restaurantId, isArchived: false },
    });
    if (!existing) throw Errors.notFound("Category not found in this restaurant");

    const archived = await prisma.menuCategory.update({
      where: { id: existing.id },
      data: { isArchived: true, isActive: false },
    });
    res.json({ success: true, data: archived });
  }),
);

router.post(
  "/:restaurantId/categories/reorder",
  requireRestaurantRole(["OWNER", "MANAGER"]),
  validateBody(reorderCategoriesSchema),
  asyncHandler(async (req, res) => {
    const restaurantId = req.restaurantAccess!.restaurantId;
    const orderedIds = req.body.orderedIds as string[];
    await prisma.$transaction(
      orderedIds.map((id, index) =>
        prisma.menuCategory.updateMany({
          where: { id, restaurantId },
          data: { sortOrder: index },
        }),
      ),
    );
    res.json({ success: true, data: { reordered: true } });
  }),
);

// ---------------- Menu Items & Upload ----------------

router.post(
  "/:restaurantId/uploads/menu-image",
  requireRestaurantRole(["OWNER", "MANAGER"]),
  upload.single("image"),
  asyncHandler(async (req, res) => {
    if (!req.file) {
      throw Errors.badRequest("Image file is required");
    }
    const imageUrl = `/uploads/menu/${req.file.filename}`;
    res.status(201).json({ success: true, data: { imageUrl } });
  }),
);

router.get(
  "/:restaurantId/items",
  requireRestaurantRole(["OWNER", "MANAGER", "STAFF", "KITCHEN"]),
  asyncHandler(async (req, res) => {
    const restaurantId = req.restaurantAccess!.restaurantId;
    const includeArchived = req.query.includeArchived === "true";
    const items = await prisma.menuItem.findMany({
      where: {
        restaurantId,
        ...(includeArchived ? {} : { isArchived: false }),
      },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      include: {
        category: { select: { id: true, name: true } },
        variants: { orderBy: { sortOrder: "asc" } },
        modifierGroups: {
          orderBy: { sortOrder: "asc" },
          include: { options: { orderBy: { sortOrder: "asc" } } },
        },
      },
    });
    res.json({ success: true, data: items });
  }),
);

router.post(
  "/:restaurantId/items",
  requireRestaurantRole(["OWNER", "MANAGER"]),
  validateBody(createMenuItemSchema),
  asyncHandler(async (req, res) => {
    const restaurantId = req.restaurantAccess!.restaurantId;
    const body = req.body;

    const category = await prisma.menuCategory.findFirst({
      where: { id: body.categoryId, restaurantId, isArchived: false },
    });
    if (!category) {
      throw Errors.badRequest("Menu category does not belong to this restaurant");
    }

    const created = await prisma.menuItem.create({
      data: {
        restaurantId,
        categoryId: body.categoryId,
        name: body.name,
        description: body.description ?? null,
        price: body.price.toFixed(2),
        imageUrl: body.imageUrl ?? null,
        dietaryTag: body.dietaryTag,
        isVeg: body.isVeg,
        isAvailable: body.isAvailable,
        isSoldOut: body.isSoldOut,
        isPopular: body.isPopular,
        prepTimeMinutes: body.prepTimeMinutes ?? null,
        spiceLevel: body.spiceLevel ?? null,
        allergens: body.allergens ?? null,
        ingredients: body.ingredients ?? null,
        sortOrder: body.sortOrder,
        variants: body.variants
          ? {
              create: body.variants.map(
                (v: {
                  name: string;
                  priceDelta: number;
                  isDefault: boolean;
                  isAvailable: boolean;
                  sortOrder: number;
                }) => ({
                  restaurantId,
                  name: v.name,
                  priceDelta: v.priceDelta.toFixed(2),
                  isDefault: v.isDefault,
                  isAvailable: v.isAvailable,
                  sortOrder: v.sortOrder,
                }),
              ),
            }
          : undefined,
        modifierGroups: body.modifierGroups
          ? {
              create: body.modifierGroups.map(
                (g: {
                  name: string;
                  isRequired: boolean;
                  minSelections: number;
                  maxSelections: number;
                  sortOrder: number;
                  options: Array<{
                    name: string;
                    priceDelta: number;
                    isAvailable: boolean;
                    sortOrder: number;
                  }>;
                }) => ({
                  restaurantId,
                  name: g.name,
                  isRequired: g.isRequired,
                  minSelections: g.minSelections,
                  maxSelections: g.maxSelections,
                  sortOrder: g.sortOrder,
                  options: {
                    create: g.options.map((o) => ({
                      restaurantId,
                      name: o.name,
                      priceDelta: o.priceDelta.toFixed(2),
                      isAvailable: o.isAvailable,
                      sortOrder: o.sortOrder,
                    })),
                  },
                }),
              ),
            }
          : undefined,
      },
      include: {
        category: { select: { id: true, name: true } },
        variants: true,
        modifierGroups: { include: { options: true } },
      },
    });

    res.status(201).json({ success: true, data: created });
  }),
);

router.patch(
  "/:restaurantId/items/:itemId",
  requireRestaurantRole(["OWNER", "MANAGER"]),
  validateBody(updateMenuItemSchema),
  asyncHandler(async (req, res) => {
    const restaurantId = req.restaurantAccess!.restaurantId;
    const itemId = String(req.params.itemId);
    const existing = await prisma.menuItem.findFirst({
      where: { id: itemId, restaurantId },
    });
    if (!existing) {
      throw Errors.notFound("Menu item not found in this restaurant");
    }

    const body = req.body;
    if (body.categoryId) {
      const cat = await prisma.menuCategory.findFirst({
        where: { id: body.categoryId, restaurantId, isArchived: false },
      });
      if (!cat) throw Errors.badRequest("Target category not found in this restaurant");
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (body.variants) {
        await tx.menuVariant.deleteMany({ where: { menuItemId: itemId, restaurantId } });
      }
      if (body.modifierGroups) {
        await tx.modifierGroup.deleteMany({ where: { menuItemId: itemId, restaurantId } });
      }

      return tx.menuItem.update({
        where: { id: itemId },
        data: {
          ...(body.categoryId !== undefined ? { categoryId: body.categoryId } : {}),
          ...(body.name !== undefined ? { name: body.name } : {}),
          ...(body.description !== undefined ? { description: body.description } : {}),
          ...(body.price !== undefined ? { price: body.price.toFixed(2) } : {}),
          ...(body.imageUrl !== undefined ? { imageUrl: body.imageUrl } : {}),
          ...(body.dietaryTag !== undefined ? { dietaryTag: body.dietaryTag } : {}),
          ...(body.isVeg !== undefined ? { isVeg: body.isVeg } : {}),
          ...(body.isAvailable !== undefined ? { isAvailable: body.isAvailable } : {}),
          ...(body.isSoldOut !== undefined ? { isSoldOut: body.isSoldOut } : {}),
          ...(body.isPopular !== undefined ? { isPopular: body.isPopular } : {}),
          ...(body.isArchived !== undefined ? { isArchived: body.isArchived } : {}),
          ...(body.prepTimeMinutes !== undefined ? { prepTimeMinutes: body.prepTimeMinutes } : {}),
          ...(body.spiceLevel !== undefined ? { spiceLevel: body.spiceLevel } : {}),
          ...(body.allergens !== undefined ? { allergens: body.allergens } : {}),
          ...(body.ingredients !== undefined ? { ingredients: body.ingredients } : {}),
          ...(body.sortOrder !== undefined ? { sortOrder: body.sortOrder } : {}),
          ...(body.variants
            ? {
                variants: {
                  create: body.variants.map(
                    (v: {
                      name: string;
                      priceDelta: number;
                      isDefault: boolean;
                      isAvailable: boolean;
                      sortOrder: number;
                    }) => ({
                      restaurantId,
                      name: v.name,
                      priceDelta: v.priceDelta.toFixed(2),
                      isDefault: v.isDefault,
                      isAvailable: v.isAvailable,
                      sortOrder: v.sortOrder,
                    }),
                  ),
                },
              }
            : {}),
          ...(body.modifierGroups
            ? {
                modifierGroups: {
                  create: body.modifierGroups.map(
                    (g: {
                      name: string;
                      isRequired: boolean;
                      minSelections: number;
                      maxSelections: number;
                      sortOrder: number;
                      options: Array<{
                        name: string;
                        priceDelta: number;
                        isAvailable: boolean;
                        sortOrder: number;
                      }>;
                    }) => ({
                      restaurantId,
                      name: g.name,
                      isRequired: g.isRequired,
                      minSelections: g.minSelections,
                      maxSelections: g.maxSelections,
                      sortOrder: g.sortOrder,
                      options: {
                        create: g.options.map((o) => ({
                          restaurantId,
                          name: o.name,
                          priceDelta: o.priceDelta.toFixed(2),
                          isAvailable: o.isAvailable,
                          sortOrder: o.sortOrder,
                        })),
                      },
                    }),
                  ),
                },
              }
            : {}),
        },
        include: {
          category: { select: { id: true, name: true } },
          variants: { orderBy: { sortOrder: "asc" } },
          modifierGroups: {
            orderBy: { sortOrder: "asc" },
            include: { options: { orderBy: { sortOrder: "asc" } } },
          },
        },
      });
    });

    res.json({ success: true, data: updated });
  }),
);

router.delete(
  "/:restaurantId/items/:itemId",
  requireRestaurantRole(["OWNER", "MANAGER"]),
  asyncHandler(async (req, res) => {
    const restaurantId = req.restaurantAccess!.restaurantId;
    const itemId = String(req.params.itemId);
    const existing = await prisma.menuItem.findFirst({ where: { id: itemId, restaurantId } });
    if (!existing) throw Errors.notFound("Menu item not found");

    const archived = await prisma.menuItem.update({
      where: { id: itemId },
      data: { isArchived: true, isAvailable: false },
    });
    res.json({ success: true, data: archived });
  }),
);

// ---------------- Tables & QR Codes ----------------

router.get(
  "/:restaurantId/tables",
  requireRestaurantRole(["OWNER", "MANAGER", "STAFF"]),
  asyncHandler(async (req, res) => {
    const restaurantId = req.restaurantAccess!.restaurantId;
    const tables = await prisma.diningTable.findMany({
      where: { restaurantId },
      orderBy: [{ tableNumber: "asc" }],
      include: {
        _count: {
          select: {
            sessions: { where: { status: "ACTIVE", expiresAt: { gt: new Date() } } },
            orders: {
              where: { status: { in: ["PENDING_APPROVAL", "CONFIRMED", "PREPARING", "READY"] } },
            },
          },
        },
      },
    });
    res.json({ success: true, data: tables });
  }),
);

router.post(
  "/:restaurantId/tables",
  requireRestaurantRole(["OWNER", "MANAGER"]),
  validateBody(createTableSchema),
  asyncHandler(async (req, res) => {
    const restaurantId = req.restaurantAccess!.restaurantId;
    const table = await prisma.diningTable.create({
      data: {
        restaurantId,
        tableNumber: req.body.tableNumber,
        label: req.body.label,
        capacity: req.body.capacity,
        isActive: req.body.isActive,
        qrToken: generateOpaqueToken(24),
      },
    });
    res.status(201).json({ success: true, data: table });
  }),
);

router.patch(
  "/:restaurantId/tables/:tableId",
  requireRestaurantRole(["OWNER", "MANAGER"]),
  validateBody(updateTableSchema),
  asyncHandler(async (req, res) => {
    const restaurantId = req.restaurantAccess!.restaurantId;
    const existing = await prisma.diningTable.findFirst({
      where: { id: String(req.params.tableId), restaurantId },
    });
    if (!existing) throw Errors.notFound("Table not found in this restaurant");

    const updated = await prisma.diningTable.update({
      where: { id: existing.id },
      data: req.body,
    });
    res.json({ success: true, data: updated });
  }),
);

router.get(
  "/:restaurantId/tables/:tableId/qr",
  requireRestaurantRole(["OWNER", "MANAGER", "STAFF"]),
  asyncHandler(async (req, res) => {
    const restaurantId = req.restaurantAccess!.restaurantId;
    const table = await prisma.diningTable.findFirst({
      where: { id: String(req.params.tableId), restaurantId },
      include: { restaurant: { select: { slug: true, name: true } } },
    });
    if (!table) throw Errors.notFound("Table not found");
    if (table.qrRevokedAt) {
      throw Errors.badRequest(
        "QR code for this table is revoked. Regenerate it to issue a new QR.",
        "QR_REVOKED",
      );
    }

    const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
    const qrUrl = `${appUrl}/r/${table.restaurant.slug}?t=${encodeURIComponent(table.qrToken)}`;
    const qrDataUrl = await QRCode.toDataURL(qrUrl, { width: 512, margin: 2 });
    const qrSvg = await QRCode.toString(qrUrl, { type: "svg", margin: 2 });

    res.json({
      success: true,
      data: {
        tableId: table.id,
        tableNumber: table.tableNumber,
        label: table.label,
        qrVersion: table.qrVersion,
        qrUrl,
        qrDataUrl,
        qrSvg,
      },
    });
  }),
);

router.post(
  "/:restaurantId/tables/:tableId/qr/regenerate",
  requireRestaurantRole(["OWNER", "MANAGER"]),
  asyncHandler(async (req, res) => {
    const restaurantId = req.restaurantAccess!.restaurantId;
    const existing = await prisma.diningTable.findFirst({
      where: { id: String(req.params.tableId), restaurantId },
    });
    if (!existing) throw Errors.notFound("Table not found");

    const updated = await prisma.$transaction(async (tx) => {
      // Expire existing active sessions for the table when QR is regenerated
      await tx.tableSession.updateMany({
        where: { tableId: existing.id, status: "ACTIVE" },
        data: { status: "EXPIRED" },
      });
      return tx.diningTable.update({
        where: { id: existing.id },
        data: {
          qrToken: generateOpaqueToken(24),
          qrVersion: existing.qrVersion + 1,
          qrRevokedAt: null,
        },
      });
    });

    await recordAuditLog({
      restaurantId,
      actorUserId: req.authUser!.id,
      actorRole: req.restaurantAccess!.role,
      action: "TABLE_QR_REGENERATED",
      targetType: "DiningTable",
      targetId: updated.id,
      ipAddress: req.ip,
    });

    res.json({ success: true, data: updated });
  }),
);

router.post(
  "/:restaurantId/tables/:tableId/qr/revoke",
  requireRestaurantRole(["OWNER", "MANAGER"]),
  asyncHandler(async (req, res) => {
    const restaurantId = req.restaurantAccess!.restaurantId;
    const existing = await prisma.diningTable.findFirst({
      where: { id: String(req.params.tableId), restaurantId },
    });
    if (!existing) throw Errors.notFound("Table not found");

    const updated = await prisma.$transaction(async (tx) => {
      await tx.tableSession.updateMany({
        where: { tableId: existing.id, status: "ACTIVE" },
        data: { status: "EXPIRED" },
      });
      return tx.diningTable.update({
        where: { id: existing.id },
        data: { qrRevokedAt: new Date() },
      });
    });

    await recordAuditLog({
      restaurantId,
      actorUserId: req.authUser!.id,
      actorRole: req.restaurantAccess!.role,
      action: "TABLE_QR_REVOKED",
      targetType: "DiningTable",
      targetId: updated.id,
      ipAddress: req.ip,
    });

    res.json({ success: true, data: updated });
  }),
);

// ---------------- Staff Management ----------------

router.get(
  "/:restaurantId/staff",
  requireRestaurantRole(["OWNER", "MANAGER"]),
  asyncHandler(async (req, res) => {
    const members = await prisma.restaurantMember.findMany({
      where: { restaurantId: req.restaurantAccess!.restaurantId },
      orderBy: [{ createdAt: "asc" }],
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            isActive: true,
            lastLoginAt: true,
          },
        },
      },
    });
    res.json({ success: true, data: members });
  }),
);

router.post(
  "/:restaurantId/staff",
  requireRestaurantRole(["OWNER"]),
  validateBody(inviteStaffSchema),
  asyncHandler(async (req, res) => {
    const restaurantId = req.restaurantAccess!.restaurantId;
    const { name, email, phone, role, temporaryPassword } = req.body;

    const existingUser = await prisma.user.findUnique({ where: { email } });
    let userId: string;

    if (existingUser) {
      const existingMember = await prisma.restaurantMember.findUnique({
        where: { restaurantId_userId: { restaurantId, userId: existingUser.id } },
      });
      if (existingMember) {
        throw Errors.conflict("This user is already a member of your restaurant");
      }
      userId = existingUser.id;
    } else {
      const passwordHash = await hashPassword(temporaryPassword);
      const user = await prisma.user.create({
        data: {
          name,
          email,
          phone: phone ?? null,
          passwordHash,
          platformRole: "USER",
        },
      });
      userId = user.id;
    }

    const member = await prisma.restaurantMember.create({
      data: {
        restaurantId,
        userId,
        role,
        isActive: true,
      },
      include: {
        user: {
          select: { id: true, name: true, email: true, phone: true, isActive: true },
        },
      },
    });

    await recordAuditLog({
      restaurantId,
      actorUserId: req.authUser!.id,
      actorRole: req.restaurantAccess!.role,
      action: "STAFF_ADDED",
      targetType: "RestaurantMember",
      targetId: member.id,
      details: { role, email },
      ipAddress: req.ip,
    });

    res.status(201).json({ success: true, data: member });
  }),
);

router.patch(
  "/:restaurantId/staff/:memberId",
  requireRestaurantRole(["OWNER"]),
  validateBody(updateStaffMemberSchema),
  asyncHandler(async (req, res) => {
    const restaurantId = req.restaurantAccess!.restaurantId;
    const existing = await prisma.restaurantMember.findFirst({
      where: { id: String(req.params.memberId), restaurantId },
    });
    if (!existing) throw Errors.notFound("Staff member not found");

    if (existing.role === "OWNER") {
      throw Errors.forbidden("Owner membership cannot be modified through staff management");
    }

    const updated = await prisma.restaurantMember.update({
      where: { id: existing.id },
      data: req.body,
      include: {
        user: { select: { id: true, name: true, email: true, phone: true, isActive: true } },
      },
    });

    await recordAuditLog({
      restaurantId,
      actorUserId: req.authUser!.id,
      actorRole: req.restaurantAccess!.role,
      action: "STAFF_UPDATED",
      targetType: "RestaurantMember",
      targetId: updated.id,
      details: req.body,
      ipAddress: req.ip,
    });

    res.json({ success: true, data: updated });
  }),
);

// ---------------- Restaurant Orders ----------------

router.get(
  "/:restaurantId/orders",
  requireRestaurantRole(["OWNER", "MANAGER", "STAFF", "KITCHEN"]),
  asyncHandler(async (req, res) => {
    const restaurantId = req.restaurantAccess!.restaurantId;
    const status =
      typeof req.query.status === "string" && req.query.status ? req.query.status : undefined;
    const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
    const page = Math.max(1, Number(req.query.page ?? 1));
    const pageSize = Math.min(100, Math.max(1, Number(req.query.pageSize ?? 25)));

    const where = {
      restaurantId,
      ...(status ? { status: status as never } : {}),
      ...(search
        ? {
            OR: [
              { orderNumber: { contains: search } },
              { customerName: { contains: search } },
              { customerPhone: { contains: search } },
            ],
          }
        : {}),
    };

    const [total, orders] = await Promise.all([
      prisma.order.count({ where }),
      prisma.order.findMany({
        where,
        orderBy: [{ createdAt: "desc" }],
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          table: { select: { tableNumber: true, label: true } },
          items: { include: { modifiers: true } },
          statusHistory: { orderBy: { createdAt: "asc" } },
          payment: true,
        },
      }),
    ]);

    res.json({
      success: true,
      data: {
        orders,
        pagination: {
          page,
          pageSize,
          total,
          totalPages: Math.max(1, Math.ceil(total / pageSize)),
        },
      },
    });
  }),
);

router.get(
  "/:restaurantId/orders/:orderId",
  requireRestaurantRole(["OWNER", "MANAGER", "STAFF", "KITCHEN"]),
  asyncHandler(async (req, res) => {
    const order = await prisma.order.findFirst({
      where: {
        id: String(req.params.orderId),
        restaurantId: req.restaurantAccess!.restaurantId,
      },
      include: {
        table: { select: { tableNumber: true, label: true } },
        items: { include: { modifiers: true } },
        statusHistory: { orderBy: { createdAt: "asc" } },
        payment: true,
        review: true,
      },
    });
    if (!order) throw Errors.notFound("Order not found in this restaurant");
    res.json({ success: true, data: order });
  }),
);

router.post(
  "/:restaurantId/orders/:orderId/approve",
  requireRestaurantRole(["OWNER", "MANAGER", "STAFF"]),
  asyncHandler(async (req, res) => {
    const updated = await transitionOrderStatus({
      restaurantId: req.restaurantAccess!.restaurantId,
      orderId: String(req.params.orderId),
      targetStatus: "CONFIRMED",
      actorUserId: req.authUser!.id,
      actorRole: req.restaurantAccess!.role,
      reason: "Order approved by restaurant",
    });
    res.json({ success: true, data: updated });
  }),
);

router.post(
  "/:restaurantId/orders/:orderId/reject",
  requireRestaurantRole(["OWNER", "MANAGER", "STAFF"]),
  validateBody(rejectOrderSchema),
  asyncHandler(async (req, res) => {
    const updated = await transitionOrderStatus({
      restaurantId: req.restaurantAccess!.restaurantId,
      orderId: String(req.params.orderId),
      targetStatus: "REJECTED",
      actorUserId: req.authUser!.id,
      actorRole: req.restaurantAccess!.role,
      reason: req.body.reason,
    });
    res.json({ success: true, data: updated });
  }),
);

router.post(
  "/:restaurantId/orders/:orderId/cancel",
  requireRestaurantRole(["OWNER", "MANAGER", "STAFF"]),
  validateBody(cancelOrderSchema),
  asyncHandler(async (req, res) => {
    const updated = await transitionOrderStatus({
      restaurantId: req.restaurantAccess!.restaurantId,
      orderId: String(req.params.orderId),
      targetStatus: "CANCELLED",
      actorUserId: req.authUser!.id,
      actorRole: req.restaurantAccess!.role,
      reason: req.body.reason,
    });
    res.json({ success: true, data: updated });
  }),
);

router.post(
  "/:restaurantId/orders/:orderId/serve",
  requireRestaurantRole(["OWNER", "MANAGER", "STAFF"]),
  asyncHandler(async (req, res) => {
    const updated = await transitionOrderStatus({
      restaurantId: req.restaurantAccess!.restaurantId,
      orderId: String(req.params.orderId),
      targetStatus: "SERVED",
      actorUserId: req.authUser!.id,
      actorRole: req.restaurantAccess!.role,
      reason: "Order served to table",
    });
    res.json({ success: true, data: updated });
  }),
);

router.post(
  "/:restaurantId/orders/:orderId/payment",
  requireRestaurantRole(["OWNER", "MANAGER", "STAFF"]),
  validateBody(recordCashPaymentSchema),
  asyncHandler(async (req, res) => {
    const payment = await recordCashCounterPayment({
      restaurantId: req.restaurantAccess!.restaurantId,
      orderId: String(req.params.orderId),
      status: req.body.status,
      actorUserId: req.authUser!.id,
      actorRole: req.restaurantAccess!.role,
      reference: req.body.reference,
    });
    res.json({ success: true, data: payment });
  }),
);

// ---------------- Notifications ----------------

router.get(
  "/:restaurantId/notifications",
  requireRestaurantRole(["OWNER", "MANAGER", "STAFF", "KITCHEN"]),
  asyncHandler(async (req, res) => {
    const notifications = await prisma.notification.findMany({
      where: { restaurantId: req.restaurantAccess!.restaurantId },
      orderBy: { createdAt: "desc" },
      take: 30,
    });
    res.json({ success: true, data: notifications });
  }),
);

router.post(
  "/:restaurantId/notifications/:notificationId/read",
  requireRestaurantRole(["OWNER", "MANAGER", "STAFF", "KITCHEN"]),
  asyncHandler(async (req, res) => {
    await prisma.notification.updateMany({
      where: {
        id: String(req.params.notificationId),
        restaurantId: req.restaurantAccess!.restaurantId,
      },
      data: { isRead: true },
    });
    res.json({ success: true, data: { read: true } });
  }),
);

// ---------------- Analytics ----------------

function getDateKeyInTimezone(date: Date, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

router.get(
  "/:restaurantId/analytics/overview",
  requireRestaurantRole(["OWNER", "MANAGER", "STAFF"]),
  asyncHandler(async (req, res) => {
    const restaurantId = req.restaurantAccess!.restaurantId;
    const settings = await prisma.restaurantSettings.findUnique({ where: { restaurantId } });
    const tz = settings?.timezone ?? "Asia/Kolkata";
    const todayKey = getDateKeyInTimezone(new Date(), tz);

    const recentOrders = await prisma.order.findMany({
      where: { restaurantId },
      orderBy: { createdAt: "desc" },
      take: 500,
      include: {
        table: { select: { tableNumber: true } },
        items: true,
      },
    });

    const todaysOrders = recentOrders.filter(
      (o) => getDateKeyInTimezone(o.createdAt, tz) === todayKey,
    );
    const validSalesOrders = todaysOrders.filter(
      (o) => o.status !== "REJECTED" && o.status !== "CANCELLED",
    );
    const todaysSales = validSalesOrders.reduce((acc, o) => acc + Number(o.totalAmount), 0);

    const statusCounts = {
      PENDING_APPROVAL: 0,
      CONFIRMED: 0,
      PREPARING: 0,
      READY: 0,
      SERVED: 0,
      REJECTED: 0,
      CANCELLED: 0,
    };

    for (const o of todaysOrders) {
      statusCounts[o.status]++;
    }

    const itemTally = new Map<string, { name: string; quantity: number; revenue: number }>();
    for (const o of validSalesOrders) {
      for (const item of o.items) {
        const cur = itemTally.get(item.itemNameSnapshot) ?? {
          name: item.itemNameSnapshot,
          quantity: 0,
          revenue: 0,
        };
        cur.quantity += item.quantity;
        cur.revenue += Number(item.lineTotal);
        itemTally.set(item.itemNameSnapshot, cur);
      }
    }

    const popularItems = [...itemTally.values()]
      .sort((a, b) => b.quantity - a.quantity)
      .slice(0, 5);

    res.json({
      success: true,
      data: {
        timezone: tz,
        currency: settings?.currency ?? "INR",
        todayDate: todayKey,
        todayOrderCount: todaysOrders.length,
        pendingApprovals: todaysOrders.filter((o) => o.status === "PENDING_APPROVAL").length,
        confirmedCount: statusCounts.CONFIRMED,
        preparingCount: statusCounts.PREPARING,
        readyCount: statusCounts.READY,
        completedCount: statusCounts.SERVED,
        todaySales: Number(todaysSales.toFixed(2)),
        averageOrderValue:
          validSalesOrders.length > 0
            ? Number((todaysSales / validSalesOrders.length).toFixed(2))
            : 0,
        popularItems,
        recentOrders: recentOrders.slice(0, 8),
      },
    });
  }),
);

router.get(
  "/:restaurantId/analytics/sales",
  requireRestaurantRole(["OWNER", "MANAGER"]),
  asyncHandler(async (req, res) => {
    const restaurantId = req.restaurantAccess!.restaurantId;
    const days = Math.min(90, Math.max(7, Number(req.query.days ?? 14)));
    const settings = await prisma.restaurantSettings.findUnique({ where: { restaurantId } });
    const tz = settings?.timezone ?? "Asia/Kolkata";

    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    const orders = await prisma.order.findMany({
      where: {
        restaurantId,
        createdAt: { gte: since },
      },
      orderBy: { createdAt: "asc" },
    });

    const dailyMap = new Map<
      string,
      { date: string; orders: number; revenue: number; cancelledOrRejected: number }
    >();
    const statusMap = new Map<string, number>();

    for (const o of orders) {
      statusMap.set(o.status, (statusMap.get(o.status) ?? 0) + 1);
      const day = getDateKeyInTimezone(o.createdAt, tz);
      const entry = dailyMap.get(day) ?? {
        date: day,
        orders: 0,
        revenue: 0,
        cancelledOrRejected: 0,
      };
      entry.orders += 1;
      if (o.status === "REJECTED" || o.status === "CANCELLED") {
        entry.cancelledOrRejected += 1;
      } else {
        entry.revenue = Number((entry.revenue + Number(o.totalAmount)).toFixed(2));
      }
      dailyMap.set(day, entry);
    }

    const totalRevenue = [...dailyMap.values()].reduce((s, d) => s + d.revenue, 0);
    const validOrderCount = orders.filter(
      (o) => o.status !== "REJECTED" && o.status !== "CANCELLED",
    ).length;

    res.json({
      success: true,
      data: {
        days,
        currency: settings?.currency ?? "INR",
        totalOrders: orders.length,
        validOrderCount,
        totalRevenue: Number(totalRevenue.toFixed(2)),
        averageOrderValue:
          validOrderCount > 0 ? Number((totalRevenue / validOrderCount).toFixed(2)) : 0,
        dailySeries: [...dailyMap.values()],
        statusDistribution: [...statusMap.entries()].map(([status, count]) => ({ status, count })),
      },
    });
  }),
);

router.get(
  "/:restaurantId/analytics/items",
  requireRestaurantRole(["OWNER", "MANAGER"]),
  asyncHandler(async (req, res) => {
    const restaurantId = req.restaurantAccess!.restaurantId;
    const days = Math.min(90, Math.max(7, Number(req.query.days ?? 30)));
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    const orderItems = await prisma.orderItem.findMany({
      where: {
        order: {
          restaurantId,
          createdAt: { gte: since },
          status: { notIn: ["REJECTED", "CANCELLED"] },
        },
      },
      include: {
        menuItem: {
          select: {
            category: { select: { name: true } },
          },
        },
      },
    });

    const itemAgg = new Map<string, { name: string; quantity: number; revenue: number }>();
    const categoryAgg = new Map<string, { category: string; quantity: number; revenue: number }>();

    for (const oi of orderItems) {
      const cur = itemAgg.get(oi.itemNameSnapshot) ?? {
        name: oi.itemNameSnapshot,
        quantity: 0,
        revenue: 0,
      };
      cur.quantity += oi.quantity;
      cur.revenue = Number((cur.revenue + Number(oi.lineTotal)).toFixed(2));
      itemAgg.set(oi.itemNameSnapshot, cur);

      const catName = oi.menuItem?.category?.name ?? "Uncategorized";
      const catCur = categoryAgg.get(catName) ?? {
        category: catName,
        quantity: 0,
        revenue: 0,
      };
      catCur.quantity += oi.quantity;
      catCur.revenue = Number((catCur.revenue + Number(oi.lineTotal)).toFixed(2));
      categoryAgg.set(catName, catCur);
    }

    res.json({
      success: true,
      data: {
        topItems: [...itemAgg.values()].sort((a, b) => b.quantity - a.quantity).slice(0, 10),
        categoryPerformance: [...categoryAgg.values()].sort((a, b) => b.revenue - a.revenue),
      },
    });
  }),
);

export default router;
