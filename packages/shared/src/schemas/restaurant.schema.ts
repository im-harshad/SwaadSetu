import { z } from "zod";
import { RESTAURANT_STATUSES } from "../constants/enums.js";

export const createRestaurantSchema = z.object({
  name: z.string().trim().min(2).max(120),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(80)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug must be lowercase alphanumeric with hyphens")
    .optional(),
  description: z.string().trim().max(1000).optional().nullable(),
  welcomeMessage: z.string().trim().max(500).optional().nullable(),
  cuisineType: z.string().trim().max(100).optional().nullable(),
  address: z.string().trim().max(300).optional().nullable(),
  phone: z.string().trim().max(20).optional().nullable(),
  email: z.string().trim().email().max(160).optional().nullable(),
  timezone: z.string().trim().min(2).max(64).default("Asia/Kolkata"),
  currency: z.string().trim().length(3).default("INR"),
  taxRatePercent: z.coerce.number().min(0).max(50).default(5),
});

export const updateRestaurantSchema = createRestaurantSchema.partial().omit({ slug: true });

export const updateRestaurantSettingsSchema = z.object({
  timezone: z.string().trim().min(2).max(64).optional(),
  currency: z.string().trim().length(3).optional(),
  taxRatePercent: z.coerce.number().min(0).max(50).optional(),
  taxLabel: z.string().trim().min(1).max(40).optional(),
  isAcceptingOrders: z.boolean().optional(),
  requireOtpForOrders: z.boolean().optional(),
  allowCashAtCounter: z.boolean().optional(),
  allowOnlinePayment: z.boolean().optional(),
  estimatedPrepBaseMins: z.coerce.number().int().min(1).max(180).optional(),
  openingHoursText: z.string().trim().max(200).optional().nullable(),
});

export const adminUpdateRestaurantStatusSchema = z.object({
  status: z.enum(RESTAURANT_STATUSES),
  reason: z.string().trim().max(300).optional(),
});

export const submitOnboardingPaymentSchema = z.object({
  planId: z.enum(["STARTER", "PRO"]),
  paymentReference: z
    .string()
    .trim()
    .min(4, "Enter a valid payment / UTR / transaction reference")
    .max(120),
  paymentNotes: z.string().trim().max(300).optional(),
});

export type CreateRestaurantInput = z.infer<typeof createRestaurantSchema>;
export type UpdateRestaurantInput = z.infer<typeof updateRestaurantSchema>;
export type UpdateRestaurantSettingsInput = z.infer<typeof updateRestaurantSettingsSchema>;
export type SubmitOnboardingPaymentInput = z.infer<typeof submitOnboardingPaymentSchema>;
