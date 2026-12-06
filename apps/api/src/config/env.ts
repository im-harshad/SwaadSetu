import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: z.string().min(1),
  DB_HOST: z.string().default("127.0.0.1"),
  DB_PORT: z.coerce.number().int().positive().default(3307),
  DB_USER: z.string().default("swaadsetu"),
  DB_PASSWORD: z.string().default(""),
  DB_NAME: z.string().default("swaadsetu"),

  API_PORT: z.coerce.number().int().positive().default(4000),
  PORT: z.coerce.number().int().positive().optional(),
  API_URL: z.string().default("http://localhost:4000"),
  CORS_ORIGIN: z.string().default("http://localhost:3000"),
  COOKIE_SAME_SITE: z.enum(["lax", "strict", "none"]).optional(),

  JWT_ACCESS_SECRET: z.string().min(16),
  JWT_REFRESH_SECRET: z.string().min(16),
  TABLE_SESSION_SECRET: z.string().min(16),
  OTP_HMAC_SECRET: z.string().min(16),
  CSRF_SECRET: z.string().min(16),

  ACCESS_TOKEN_TTL: z.string().default("15m"),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().positive().default(7),
  TABLE_SESSION_TTL_HOURS: z.coerce.number().int().positive().default(4),

  OTP_MODE: z.enum(["dev", "sms"]).default("dev"),
  OTP_EXPIRY_SECONDS: z.coerce.number().int().positive().default(300),
  OTP_RESEND_COOLDOWN_SECONDS: z.coerce.number().int().nonnegative().default(30),
  OTP_MAX_ATTEMPTS: z.coerce.number().int().positive().default(5),

  SMS_PROVIDER: z.string().default("none"),
  SMS_PROVIDER_API_KEY: z.string().optional().default(""),
  SMS_PROVIDER_SENDER_ID: z.string().optional().default(""),

  SMTP_HOST: z.string().optional().default(""),
  SMTP_PORT: z.coerce.number().int().positive().default(587),
  SMTP_SECURE: z
    .string()
    .optional()
    .default("false")
    .transform((v) => v === "true"),
  SMTP_USER: z.string().optional().default(""),
  SMTP_PASS: z.string().optional().default(""),
  SMTP_FROM: z.string().default("SwaadSetu <no-reply@swaadsetu.local>"),

  ONLINE_PAYMENTS_ENABLED: z
    .string()
    .optional()
    .default("false")
    .transform((v) => v === "true"),
  PAYMENT_PROVIDER: z.string().default("none"),
  PAYMENT_PROVIDER_KEY_ID: z.string().optional().default(""),
  PAYMENT_PROVIDER_KEY_SECRET: z.string().optional().default(""),
  PAYMENT_WEBHOOK_SECRET: z.string().optional().default(""),

  MAX_UPLOAD_SIZE_MB: z.coerce.number().int().positive().default(5),
  UPLOAD_DIR: z.string().default("./uploads"),
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  console.error("Invalid environment configuration:", parsed.error.flatten().fieldErrors);
  throw new Error("Environment validation failed");
}

export const env = parsed.data;
