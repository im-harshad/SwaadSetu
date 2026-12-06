import crypto from "node:crypto";
import { env } from "../config/env.js";
import { prisma } from "../config/prisma.js";
import { Errors } from "../utils/errors.js";
import { recordAuditLog } from "./audit.service.js";

export interface PaymentProviderAdapter {
  readonly providerName: string;
  createPaymentIntent(params: {
    orderId: string;
    amountDecimal: string;
    currency: string;
  }): Promise<{ providerOrderId: string; checkoutMetadata: Record<string, unknown> }>;
  verifyWebhookSignature(rawBody: string, signatureHeader: string): boolean;
}

class UnconfiguredOnlinePaymentAdapter implements PaymentProviderAdapter {
  readonly providerName = env.PAYMENT_PROVIDER;

  async createPaymentIntent(): Promise<never> {
    throw Errors.configError(
      "Online payments are disabled or provider credentials are not configured. Use Cash at Counter or configure PAYMENT_PROVIDER credentials.",
      "ONLINE_PAYMENT_DISABLED",
    );
  }

  verifyWebhookSignature(rawBody: string, signatureHeader: string): boolean {
    if (!env.PAYMENT_WEBHOOK_SECRET || !signatureHeader) {
      return false;
    }
    const expected = crypto
      .createHmac("sha256", env.PAYMENT_WEBHOOK_SECRET)
      .update(rawBody)
      .digest("hex");
    const a = Buffer.from(expected, "utf8");
    const b = Buffer.from(signatureHeader, "utf8");
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }
}

export const paymentAdapter: PaymentProviderAdapter = new UnconfiguredOnlinePaymentAdapter();

export async function recordCashCounterPayment(params: {
  restaurantId: string;
  orderId: string;
  status: "PAID" | "REFUNDED";
  actorUserId: string;
  actorRole: string;
  reference?: string;
}) {
  const order = await prisma.order.findFirst({
    where: { id: params.orderId, restaurantId: params.restaurantId },
    include: { payment: true },
  });

  if (!order) {
    throw Errors.notFound("Order not found in this restaurant");
  }

  const updated = await prisma.$transaction(async (tx) => {
    const payment = await tx.payment.upsert({
      where: { orderId: order.id },
      create: {
        restaurantId: params.restaurantId,
        orderId: order.id,
        method: "CASH_AT_COUNTER",
        status: params.status,
        amount: order.totalAmount,
        currency: order.currency,
        provider: "cash-counter",
        providerPaymentId: params.reference ?? null,
        recordedByUserId: params.actorUserId,
        paidAt: params.status === "PAID" ? new Date() : null,
      },
      update: {
        status: params.status,
        providerPaymentId: params.reference ?? order.payment?.providerPaymentId ?? null,
        recordedByUserId: params.actorUserId,
        paidAt: params.status === "PAID" ? new Date() : (order.payment?.paidAt ?? null),
      },
    });

    await tx.order.update({
      where: { id: order.id },
      data: { paymentStatus: params.status },
    });

    return payment;
  });

  await recordAuditLog({
    restaurantId: params.restaurantId,
    actorUserId: params.actorUserId,
    actorRole: params.actorRole,
    action: `PAYMENT_${params.status}`,
    targetType: "Payment",
    targetId: updated.id,
    details: { orderId: order.id, method: "CASH_AT_COUNTER", amount: order.totalAmount.toString() },
  });

  return updated;
}

export async function handleVerifiedPaymentWebhook(params: {
  rawBody: string;
  signature: string;
  payload: {
    providerOrderId: string;
    providerPaymentId: string;
    status: "PAID" | "FAILED";
  };
}) {
  if (!env.ONLINE_PAYMENTS_ENABLED) {
    throw Errors.configError("Online payments are disabled", "ONLINE_PAYMENT_DISABLED");
  }

  const valid = paymentAdapter.verifyWebhookSignature(params.rawBody, params.signature);
  if (!valid) {
    throw Errors.unauthorized("Invalid payment webhook signature", "INVALID_WEBHOOK_SIGNATURE");
  }

  const payment = await prisma.payment.findFirst({
    where: { providerOrderId: params.payload.providerOrderId },
  });
  if (!payment) {
    throw Errors.notFound("Payment record for provider order not found");
  }

  return prisma.$transaction(async (tx) => {
    const updated = await tx.payment.update({
      where: { id: payment.id },
      data: {
        status: params.payload.status,
        providerPaymentId: params.payload.providerPaymentId,
        verifiedViaWebhook: true,
        paidAt: params.payload.status === "PAID" ? new Date() : null,
      },
    });

    await tx.order.update({
      where: { id: payment.orderId },
      data: { paymentStatus: params.payload.status },
    });

    return updated;
  });
}
