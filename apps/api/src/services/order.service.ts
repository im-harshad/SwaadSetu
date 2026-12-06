import {
  calculateLineUnitPaise,
  calculateOrderTotals,
  canRoleTransitionOrder,
  paiseToDecimalString,
  type CreateOrderInput,
  type OrderItemInput,
  type OrderStatus,
  type RestaurantRole,
} from "@swaadsetu/shared";
import { prisma } from "../config/prisma.js";
import { emitOrderLifecycleEvent, emitRestaurantNotification } from "../sockets/index.js";
import { Errors } from "../utils/errors.js";

interface ValidatedOrderLine {
  menuItemId: string;
  itemNameSnapshot: string;
  variantNameSnapshot: string | null;
  basePriceSnapshot: string;
  variantPriceDeltaSnapshot: string;
  unitPriceSnapshot: string;
  quantity: number;
  lineTotal: string;
  specialInstructions: string | null;
  prepTimeMinutes: number | null;
  modifiers: Array<{
    modifierOptionId: string;
    modifierGroupNameSnapshot: string;
    modifierOptionNameSnapshot: string;
    priceDeltaSnapshot: string;
  }>;
  pricingInput: {
    basePrice: string;
    variantPriceDelta: string;
    modifierPriceDeltas: string[];
    quantity: number;
  };
}

export async function validateAndPriceCartItems(
  restaurantId: string,
  requestedItems: OrderItemInput[],
) {
  const restaurant = await prisma.restaurant.findUnique({
    where: { id: restaurantId },
    include: { settings: true },
  });

  if (!restaurant || restaurant.status !== "ACTIVE") {
    throw Errors.notFound("Restaurant is not available for ordering");
  }

  if (restaurant.settings && !restaurant.settings.isAcceptingOrders) {
    throw Errors.badRequest(
      "This restaurant is not accepting new orders right now.",
      "ORDERS_PAUSED",
    );
  }

  const itemIds = [...new Set(requestedItems.map((i) => i.menuItemId))];
  const dbItems = await prisma.menuItem.findMany({
    where: {
      id: { in: itemIds },
      restaurantId,
      isArchived: false,
    },
    include: {
      variants: true,
      modifierGroups: {
        include: { options: true },
      },
    },
  });

  const itemMap = new Map(dbItems.map((item) => [item.id, item]));
  const validatedLines: ValidatedOrderLine[] = [];

  for (const reqItem of requestedItems) {
    const dbItem = itemMap.get(reqItem.menuItemId);
    if (!dbItem) {
      throw Errors.badRequest(
        "One or more menu items were not found in this restaurant.",
        "INVALID_MENU_ITEM",
      );
    }
    if (!dbItem.isAvailable || dbItem.isSoldOut) {
      throw Errors.badRequest(
        `${dbItem.name} is currently unavailable or sold out.`,
        "ITEM_UNAVAILABLE",
      );
    }

    let variantName: string | null = null;
    let variantDelta = "0.00";
    if (reqItem.variantId) {
      const variant = dbItem.variants.find(
        (v) => v.id === reqItem.variantId && v.restaurantId === restaurantId,
      );
      if (!variant || !variant.isAvailable) {
        throw Errors.badRequest(
          `Selected variant for ${dbItem.name} is invalid or unavailable.`,
          "INVALID_VARIANT",
        );
      }
      variantName = variant.name;
      variantDelta = variant.priceDelta.toFixed(2);
    } else if (dbItem.variants.length > 0) {
      const defaultVar = dbItem.variants.find((v) => v.isDefault && v.isAvailable);
      if (defaultVar) {
        variantName = defaultVar.name;
        variantDelta = defaultVar.priceDelta.toFixed(2);
      }
    }

    const selectedOptionIds = new Set(reqItem.modifierOptionIds);
    const chosenModifiers: ValidatedOrderLine["modifiers"] = [];
    const optionMap = new Map<
      string,
      { groupId: string; groupName: string; optionName: string; priceDelta: string }
    >();

    for (const group of dbItem.modifierGroups) {
      let groupSelectionCount = 0;
      for (const opt of group.options) {
        if (selectedOptionIds.has(opt.id)) {
          if (!opt.isAvailable) {
            throw Errors.badRequest(
              `Modifier option ${opt.name} is currently unavailable.`,
              "UNAVAILABLE_MODIFIER",
            );
          }
          groupSelectionCount++;
          optionMap.set(opt.id, {
            groupId: group.id,
            groupName: group.name,
            optionName: opt.name,
            priceDelta: opt.priceDelta.toFixed(2),
          });
        }
      }

      if (group.isRequired && groupSelectionCount < Math.max(1, group.minSelections)) {
        throw Errors.badRequest(
          `Please select at least ${Math.max(1, group.minSelections)} option(s) for ${group.name} on ${dbItem.name}.`,
          "MISSING_REQUIRED_MODIFIER",
        );
      }
      if (groupSelectionCount < group.minSelections) {
        throw Errors.badRequest(
          `Please select at least ${group.minSelections} option(s) for ${group.name}.`,
          "MIN_MODIFIERS_NOT_MET",
        );
      }
      if (groupSelectionCount > group.maxSelections) {
        throw Errors.badRequest(
          `You can select at most ${group.maxSelections} option(s) for ${group.name}.`,
          "MAX_MODIFIERS_EXCEEDED",
        );
      }
    }

    // Ensure no foreign modifier IDs from another item or restaurant were injected
    for (const selectedId of selectedOptionIds) {
      const matched = optionMap.get(selectedId);
      if (!matched) {
        throw Errors.badRequest(
          `Invalid customization option selected for ${dbItem.name}.`,
          "INVALID_MODIFIER",
        );
      }
      chosenModifiers.push({
        modifierOptionId: selectedId,
        modifierGroupNameSnapshot: matched.groupName,
        modifierOptionNameSnapshot: matched.optionName,
        priceDeltaSnapshot: matched.priceDelta,
      });
    }

    const basePriceStr = dbItem.price.toFixed(2);
    const modifierDeltas = chosenModifiers.map((m) => m.priceDeltaSnapshot);
    const unitPaise = calculateLineUnitPaise({
      basePrice: basePriceStr,
      variantPriceDelta: variantDelta,
      modifierPriceDeltas: modifierDeltas,
    });
    const lineTotalPaise = unitPaise * reqItem.quantity;

    validatedLines.push({
      menuItemId: dbItem.id,
      itemNameSnapshot: dbItem.name,
      variantNameSnapshot: variantName,
      basePriceSnapshot: basePriceStr,
      variantPriceDeltaSnapshot: variantDelta,
      unitPriceSnapshot: paiseToDecimalString(unitPaise),
      quantity: reqItem.quantity,
      lineTotal: paiseToDecimalString(lineTotalPaise),
      specialInstructions: reqItem.specialInstructions?.trim() || null,
      prepTimeMinutes: dbItem.prepTimeMinutes,
      modifiers: chosenModifiers,
      pricingInput: {
        basePrice: basePriceStr,
        variantPriceDelta: variantDelta,
        modifierPriceDeltas: modifierDeltas,
        quantity: reqItem.quantity,
      },
    });
  }

  const taxRatePercent = restaurant.settings ? Number(restaurant.settings.taxRatePercent) : 5;
  const breakdown = calculateOrderTotals({
    items: validatedLines.map((l) => l.pricingInput),
    taxRatePercent,
    discountAmount: 0,
  });

  const itemPrepTimes = validatedLines
    .map((l) => l.prepTimeMinutes)
    .filter((v): v is number => v !== null);
  const estimatedPrepMinutes =
    itemPrepTimes.length > 0
      ? Math.max(...itemPrepTimes)
      : (restaurant.settings?.estimatedPrepBaseMins ?? 15);

  return {
    restaurant,
    validatedLines,
    breakdown,
    estimatedPrepMinutes,
  };
}

function generateOrderNumber(): string {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, "0");
  const d = String(now.getUTCDate()).padStart(2, "0");
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `SS-${y}${m}${d}-${rand}`;
}

export async function createCustomerOrder(params: {
  input: CreateOrderInput;
  tableSession: { id: string; restaurantId: string; tableId: string; tableNumber: string };
}) {
  const { input, tableSession } = params;

  if (input.restaurantId !== tableSession.restaurantId) {
    throw Errors.forbidden("Order restaurant does not match active table session");
  }

  // Idempotency check before creating a duplicate order
  const existing = await prisma.order.findUnique({
    where: {
      restaurantId_idempotencyKey: {
        restaurantId: input.restaurantId,
        idempotencyKey: input.idempotencyKey,
      },
    },
    include: {
      table: { select: { tableNumber: true, label: true } },
      items: { include: { modifiers: true } },
      statusHistory: { orderBy: { createdAt: "asc" } },
      payment: true,
    },
  });

  if (existing) {
    return { order: existing, deduplicated: true };
  }

  const { restaurant, validatedLines, breakdown, estimatedPrepMinutes } =
    await validateAndPriceCartItems(input.restaurantId, input.items);

  if (input.paymentMethod === "ONLINE" && !restaurant.settings?.allowOnlinePayment) {
    throw Errors.badRequest(
      "Online payment is not enabled for this restaurant.",
      "ONLINE_PAYMENT_DISABLED",
    );
  }

  const requireOtp = restaurant.settings?.requireOtpForOrders ?? true;

  const createdOrder = await prisma.$transaction(async (tx) => {
    if (requireOtp) {
      const otpRecord = await tx.otpVerification.findUnique({
        where: { id: input.otpVerificationId },
      });
      if (
        !otpRecord ||
        otpRecord.restaurantId !== input.restaurantId ||
        otpRecord.phone !== input.customerPhone ||
        !otpRecord.verifiedAt ||
        otpRecord.consumedAt
      ) {
        throw Errors.badRequest(
          "Valid, verified OTP is required before placing an order.",
          "OTP_REQUIRED",
        );
      }

      const consumeResult = await tx.otpVerification.updateMany({
        where: {
          id: otpRecord.id,
          consumedAt: null,
          verifiedAt: { not: null },
        },
        data: { consumedAt: new Date() },
      });

      if (consumeResult.count === 0) {
        throw Errors.conflict("OTP verification has already been consumed.", "OTP_ALREADY_USED");
      }
    }

    const orderNumber = generateOrderNumber();

    const order = await tx.order.create({
      data: {
        restaurantId: input.restaurantId,
        tableId: tableSession.tableId,
        tableSessionId: tableSession.id,
        orderNumber,
        idempotencyKey: input.idempotencyKey,
        customerName: input.customerName,
        customerPhone: input.customerPhone,
        otpVerificationId: input.otpVerificationId,
        status: "PENDING_APPROVAL",
        subtotal: breakdown.subtotalDecimal,
        discountAmount: breakdown.discountDecimal,
        taxRatePercent: breakdown.taxRatePercent.toFixed(2),
        taxAmount: breakdown.taxAmountDecimal,
        totalAmount: breakdown.totalDecimal,
        currency: restaurant.settings?.currency ?? "INR",
        paymentMethod: input.paymentMethod,
        paymentStatus: "PENDING",
        customerNotes: input.customerNotes?.trim() || null,
        estimatedPrepMinutes,
        items: {
          create: validatedLines.map((line) => ({
            menuItemId: line.menuItemId,
            itemNameSnapshot: line.itemNameSnapshot,
            variantNameSnapshot: line.variantNameSnapshot,
            basePriceSnapshot: line.basePriceSnapshot,
            variantPriceDeltaSnapshot: line.variantPriceDeltaSnapshot,
            unitPriceSnapshot: line.unitPriceSnapshot,
            quantity: line.quantity,
            lineTotal: line.lineTotal,
            specialInstructions: line.specialInstructions,
            modifiers: {
              create: line.modifiers,
            },
          })),
        },
        statusHistory: {
          create: {
            fromStatus: null,
            toStatus: "PENDING_APPROVAL",
            changedByRole: "CUSTOMER",
            reason: "Order placed by customer at table",
          },
        },
        payment: {
          create: {
            restaurantId: input.restaurantId,
            method: input.paymentMethod,
            status: "PENDING",
            amount: breakdown.totalDecimal,
            currency: restaurant.settings?.currency ?? "INR",
            provider: input.paymentMethod === "CASH_AT_COUNTER" ? "cash-counter" : "unconfigured",
          },
        },
      },
      include: {
        table: { select: { tableNumber: true, label: true } },
        items: { include: { modifiers: true } },
        statusHistory: { orderBy: { createdAt: "asc" } },
        payment: true,
      },
    });

    const notification = await tx.notification.create({
      data: {
        restaurantId: input.restaurantId,
        type: "ORDER_CREATED",
        title: `New Order ${order.orderNumber}`,
        message: `Table ${tableSession.tableNumber} placed an order for ${breakdown.totalDecimal} ${order.currency}.`,
        metadataJson: {
          orderId: order.id,
          orderNumber: order.orderNumber,
          tableNumber: tableSession.tableNumber,
        },
      },
    });

    return { order, notification };
  });

  emitOrderLifecycleEvent("order:created", {
    orderId: createdOrder.order.id,
    orderNumber: createdOrder.order.orderNumber,
    restaurantId: createdOrder.order.restaurantId,
    tableId: createdOrder.order.tableId,
    tableNumber: createdOrder.order.table.tableNumber,
    status: createdOrder.order.status,
    totalAmount: createdOrder.order.totalAmount.toString(),
    estimatedPrepMinutes: createdOrder.order.estimatedPrepMinutes,
    updatedAt: createdOrder.order.updatedAt.toISOString(),
  });

  emitRestaurantNotification(input.restaurantId, {
    id: createdOrder.notification.id,
    type: createdOrder.notification.type,
    title: createdOrder.notification.title,
    message: createdOrder.notification.message,
    createdAt: createdOrder.notification.createdAt.toISOString(),
  });

  return { order: createdOrder.order, deduplicated: false };
}

const STATUS_TO_SOCKET_EVENT: Record<OrderStatus, string> = {
  PENDING_APPROVAL: "order:created",
  CONFIRMED: "order:confirmed",
  PREPARING: "order:preparing",
  READY: "order:ready",
  SERVED: "order:served",
  REJECTED: "order:rejected",
  CANCELLED: "order:cancelled",
};

export async function transitionOrderStatus(params: {
  restaurantId: string;
  orderId: string;
  targetStatus: OrderStatus;
  actorUserId: string;
  actorRole: RestaurantRole;
  reason?: string;
}) {
  const result = await prisma.$transaction(async (tx) => {
    const order = await tx.order.findFirst({
      where: {
        id: params.orderId,
        restaurantId: params.restaurantId,
      },
      include: {
        table: { select: { tableNumber: true } },
      },
    });

    if (!order) {
      throw Errors.notFound("Order not found in this restaurant");
    }

    if (order.status === params.targetStatus) {
      throw Errors.conflict(
        `Order is already in ${params.targetStatus} status.`,
        "DUPLICATE_TRANSITION",
      );
    }

    if (!canRoleTransitionOrder(params.actorRole, order.status, params.targetStatus)) {
      throw Errors.forbidden(
        `Role ${params.actorRole} cannot transition order from ${order.status} to ${params.targetStatus}.`,
        "INVALID_STATUS_TRANSITION",
      );
    }

    const now = new Date();
    const timestampUpdates: Partial<{
      confirmedAt: Date;
      preparingAt: Date;
      readyAt: Date;
      servedAt: Date;
      rejectionReason: string;
      cancellationReason: string;
    }> = {};

    if (params.targetStatus === "CONFIRMED") timestampUpdates.confirmedAt = now;
    if (params.targetStatus === "PREPARING") timestampUpdates.preparingAt = now;
    if (params.targetStatus === "READY") timestampUpdates.readyAt = now;
    if (params.targetStatus === "SERVED") timestampUpdates.servedAt = now;
    if (params.targetStatus === "REJECTED") {
      timestampUpdates.rejectionReason = params.reason ?? "Rejected by restaurant";
    }
    if (params.targetStatus === "CANCELLED") {
      timestampUpdates.cancellationReason = params.reason ?? "Cancelled by restaurant";
    }

    // Optimistic concurrency check on current status prevents double transitions
    const updateGuard = await tx.order.updateMany({
      where: {
        id: order.id,
        restaurantId: params.restaurantId,
        status: order.status,
      },
      data: {
        status: params.targetStatus,
        ...timestampUpdates,
      },
    });

    if (updateGuard.count === 0) {
      throw Errors.conflict(
        "Order status changed concurrently; please refresh.",
        "CONCURRENT_MODIFICATION",
      );
    }

    await tx.orderStatusHistory.create({
      data: {
        orderId: order.id,
        fromStatus: order.status,
        toStatus: params.targetStatus,
        changedByUserId: params.actorUserId,
        changedByRole: params.actorRole,
        reason: params.reason ?? null,
      },
    });

    const updated = await tx.order.findUniqueOrThrow({
      where: { id: order.id },
      include: {
        table: { select: { tableNumber: true, label: true } },
        items: { include: { modifiers: true } },
        statusHistory: { orderBy: { createdAt: "asc" } },
        payment: true,
      },
    });

    return updated;
  });

  const eventName = STATUS_TO_SOCKET_EVENT[result.status];
  emitOrderLifecycleEvent(eventName, {
    orderId: result.id,
    orderNumber: result.orderNumber,
    restaurantId: result.restaurantId,
    tableId: result.tableId,
    tableNumber: result.table.tableNumber,
    status: result.status,
    totalAmount: result.totalAmount.toString(),
    estimatedPrepMinutes: result.estimatedPrepMinutes,
    rejectionReason: result.rejectionReason,
    cancellationReason: result.cancellationReason,
    updatedAt: result.updatedAt.toISOString(),
  });

  if (result.status === "CONFIRMED") {
    emitOrderLifecycleEvent("order:approved", {
      orderId: result.id,
      orderNumber: result.orderNumber,
      restaurantId: result.restaurantId,
      tableId: result.tableId,
      tableNumber: result.table.tableNumber,
      status: result.status,
      totalAmount: result.totalAmount.toString(),
      estimatedPrepMinutes: result.estimatedPrepMinutes,
      updatedAt: result.updatedAt.toISOString(),
    });
  }

  return result;
}
