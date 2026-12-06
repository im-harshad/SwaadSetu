import { z } from "zod";
import { ORDER_STATUSES, PAYMENT_METHODS } from "../constants/enums.js";

export const orderItemInputSchema = z.object({
  menuItemId: z.string().min(1),
  variantId: z.string().min(1).optional().nullable(),
  modifierOptionIds: z.array(z.string().min(1)).default([]),
  quantity: z.coerce.number().int().min(1).max(50),
  specialInstructions: z.string().trim().max(300).optional().nullable(),
});

export const cartPreviewSchema = z.object({
  restaurantId: z.string().min(1),
  items: z.array(orderItemInputSchema).min(1),
  promoCode: z.string().trim().max(40).optional(),
});

export const createOrderSchema = z.object({
  restaurantId: z.string().min(1),
  tableSessionToken: z.string().min(10).optional(),
  customerName: z.string().trim().min(2, "Name is required").max(100),
  customerPhone: z
    .string()
    .trim()
    .regex(/^\+?[0-9]{10,15}$/, "Valid 10-15 digit phone number required"),
  otpVerificationId: z.string().min(1, "OTP verification is required"),
  paymentMethod: z.enum(PAYMENT_METHODS).default("CASH_AT_COUNTER"),
  customerNotes: z.string().trim().max(400).optional().nullable(),
  idempotencyKey: z.string().trim().min(8).max(100),
  items: z.array(orderItemInputSchema).min(1, "Order must contain at least one item"),
});

export const rejectOrderSchema = z.object({
  reason: z.string().trim().min(3, "Rejection reason is required").max(300),
});

export const cancelOrderSchema = z.object({
  reason: z.string().trim().min(3, "Cancellation reason is required").max(300),
});

export const updateOrderStatusSchema = z.object({
  status: z.enum(ORDER_STATUSES),
  reason: z.string().trim().max(300).optional(),
});

export const requestOtpSchema = z.object({
  restaurantId: z.string().min(1),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9]{10,15}$/, "Enter a valid 10-15 digit phone number"),
  tableSessionToken: z.string().min(10).optional(),
});

export const verifyOtpSchema = z.object({
  verificationId: z.string().min(1),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9]{10,15}$/),
  otp: z
    .string()
    .trim()
    .regex(/^[0-9]{6}$/, "Enter the 6-digit OTP"),
});

export const createReviewSchema = z.object({
  rating: z.coerce.number().int().min(1).max(5),
  comment: z.string().trim().max(1000).optional().nullable(),
});

export const recordCashPaymentSchema = z.object({
  status: z.enum(["PAID", "REFUNDED"]),
  reference: z.string().trim().max(120).optional(),
});

export type OrderItemInput = z.infer<typeof orderItemInputSchema>;
export type CartPreviewInput = z.infer<typeof cartPreviewSchema>;
export type CreateOrderInput = z.infer<typeof createOrderSchema>;
export type RequestOtpInput = z.infer<typeof requestOtpSchema>;
export type VerifyOtpInput = z.infer<typeof verifyOtpSchema>;
export type CreateReviewInput = z.infer<typeof createReviewSchema>;
