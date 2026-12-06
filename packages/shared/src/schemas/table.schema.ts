import { z } from "zod";

export const createTableSchema = z.object({
  tableNumber: z.string().trim().min(1, "Table number is required").max(20),
  label: z.string().trim().min(1, "Table label is required").max(60),
  capacity: z.coerce.number().int().min(1).max(50).default(4),
  isActive: z.boolean().default(true),
});

export const updateTableSchema = createTableSchema.partial();

export const resolveTableSchema = z.object({
  slug: z.string().trim().min(1),
  token: z.string().trim().min(8).max(128),
});

export const createTableSessionSchema = z.object({
  restaurantSlug: z.string().trim().min(1),
  qrToken: z.string().trim().min(8).max(128),
  guestCount: z.coerce.number().int().min(1).max(30).optional(),
});

export type CreateTableInput = z.infer<typeof createTableSchema>;
export type UpdateTableInput = z.infer<typeof updateTableSchema>;
export type CreateTableSessionInput = z.infer<typeof createTableSessionSchema>;
