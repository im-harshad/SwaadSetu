import { env } from "../config/env.js";
import { logger } from "../config/logger.js";
import { prisma } from "../config/prisma.js";
import { generateSixDigitOtp, hmacOtp, timingSafeEqualHex } from "../utils/crypto.js";
import { Errors } from "../utils/errors.js";

export interface OtpDeliveryAdapter {
  sendOtp(params: { phone: string; otp: string; restaurantName: string }): Promise<void>;
}

class DevConsoleOtpAdapter implements OtpDeliveryAdapter {
  async sendOtp(params: { phone: string; otp: string; restaurantName: string }): Promise<void> {
    if (env.NODE_ENV === "production") {
      throw Errors.configError("Development OTP mode is disabled in production");
    }
    const maskedPhone =
      params.phone.length > 4
        ? `${"*".repeat(params.phone.length - 4)}${params.phone.slice(-4)}`
        : params.phone;
    logger.info(
      {
        mode: "DEV_ONLY",
        restaurantName: params.restaurantName,
        phone: maskedPhone,
        otp: params.otp,
        expiresInSeconds: env.OTP_EXPIRY_SECONDS,
      },
      `[DEV-ONLY OTP] Verification code for ${maskedPhone} at ${params.restaurantName}: ${params.otp}`,
    );
  }
}

class ProductionSmsOtpAdapter implements OtpDeliveryAdapter {
  async sendOtp(_params: { phone: string; otp: string; restaurantName: string }): Promise<void> {
    if (env.SMS_PROVIDER === "none" || !env.SMS_PROVIDER_API_KEY) {
      throw Errors.configError(
        "SMS OTP delivery is not configured. Configure SMS_PROVIDER and SMS_PROVIDER_API_KEY, or use OTP_MODE=dev in local development.",
        "SMS_PROVIDER_NOT_CONFIGURED",
      );
    }
    throw Errors.configError(
      `SMS provider '${env.SMS_PROVIDER}' adapter is not wired to live credentials.`,
      "SMS_PROVIDER_NOT_CONFIGURED",
    );
  }
}

function getOtpAdapter(): OtpDeliveryAdapter {
  if (env.OTP_MODE === "dev" && env.NODE_ENV !== "production") {
    return new DevConsoleOtpAdapter();
  }
  return new ProductionSmsOtpAdapter();
}

export async function requestCustomerOtp(params: {
  restaurantId: string;
  phone: string;
  tableSessionId?: string | null;
}) {
  const restaurant = await prisma.restaurant.findUnique({
    where: { id: params.restaurantId },
    select: { id: true, name: true, status: true },
  });

  if (!restaurant || restaurant.status !== "ACTIVE") {
    throw Errors.notFound("Restaurant is not available");
  }

  const now = new Date();
  const latest = await prisma.otpVerification.findFirst({
    where: {
      restaurantId: params.restaurantId,
      phone: params.phone,
    },
    orderBy: { createdAt: "desc" },
  });

  if (latest && latest.resendAvailableAt.getTime() > now.getTime()) {
    const waitSeconds = Math.ceil((latest.resendAvailableAt.getTime() - now.getTime()) / 1000);
    throw Errors.tooManyRequests(
      `Please wait ${waitSeconds} seconds before requesting another OTP.`,
      "OTP_RESEND_COOLDOWN",
    );
  }

  // Enforce hourly per-phone limit (max 10 requests in 60 minutes)
  const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);
  const recentCount = await prisma.otpVerification.count({
    where: {
      restaurantId: params.restaurantId,
      phone: params.phone,
      createdAt: { gte: oneHourAgo },
    },
  });
  if (recentCount >= 10) {
    throw Errors.tooManyRequests(
      "Maximum OTP requests reached for this number. Please try again later.",
      "OTP_HOURLY_LIMIT",
    );
  }

  const otp = generateSixDigitOtp();
  const expiresAt = new Date(now.getTime() + env.OTP_EXPIRY_SECONDS * 1000);
  const resendAvailableAt = new Date(now.getTime() + env.OTP_RESEND_COOLDOWN_SECONDS * 1000);

  // Create record first with placeholder then store verificationId-bound HMAC
  const record = await prisma.$transaction(async (tx) => {
    const created = await tx.otpVerification.create({
      data: {
        restaurantId: params.restaurantId,
        tableSessionId: params.tableSessionId ?? null,
        phone: params.phone,
        otpHash: "pending",
        maxAttempts: env.OTP_MAX_ATTEMPTS,
        expiresAt,
        resendAvailableAt,
      },
    });
    const hash = hmacOtp(created.id, otp);
    return tx.otpVerification.update({
      where: { id: created.id },
      data: { otpHash: hash },
    });
  });

  const adapter = getOtpAdapter();
  await adapter.sendOtp({
    phone: params.phone,
    otp,
    restaurantName: restaurant.name,
  });

  return {
    verificationId: record.id,
    expiresAt: record.expiresAt.toISOString(),
    resendAvailableAt: record.resendAvailableAt.toISOString(),
    mode: env.NODE_ENV !== "production" && env.OTP_MODE === "dev" ? "dev-log" : "sms",
  };
}

export async function verifyCustomerOtp(params: {
  verificationId: string;
  phone: string;
  otp: string;
}) {
  const record = await prisma.otpVerification.findUnique({
    where: { id: params.verificationId },
  });

  if (!record || record.phone !== params.phone) {
    throw Errors.badRequest("Invalid OTP verification request.", "INVALID_OTP_RECORD");
  }

  if (record.consumedAt) {
    throw Errors.badRequest("This OTP has already been used.", "OTP_ALREADY_USED");
  }

  if (record.expiresAt.getTime() <= Date.now()) {
    throw Errors.badRequest("Your OTP has expired. Please request a new code.", "OTP_EXPIRED");
  }

  if (record.attempts >= record.maxAttempts) {
    throw Errors.tooManyRequests(
      "Too many invalid OTP attempts. Please request a new code.",
      "OTP_MAX_ATTEMPTS",
    );
  }

  const candidateHash = hmacOtp(record.id, params.otp);
  const isMatch = timingSafeEqualHex(record.otpHash, candidateHash);

  if (!isMatch) {
    const nextAttempts = record.attempts + 1;
    await prisma.otpVerification.update({
      where: { id: record.id },
      data: { attempts: nextAttempts },
    });
    const remaining = Math.max(0, record.maxAttempts - nextAttempts);
    throw Errors.badRequest(
      remaining > 0
        ? `Invalid OTP code. ${remaining} attempt${remaining === 1 ? "" : "s"} remaining.`
        : "Invalid OTP code. Maximum attempts exceeded; please request a new code.",
      "INVALID_OTP",
    );
  }

  const updated = await prisma.otpVerification.update({
    where: { id: record.id },
    data: {
      verifiedAt: record.verifiedAt ?? new Date(),
    },
  });

  return {
    verificationId: updated.id,
    verified: true,
    verifiedAt: updated.verifiedAt!.toISOString(),
  };
}
