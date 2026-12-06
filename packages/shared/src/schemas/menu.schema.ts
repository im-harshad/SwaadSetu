import { z } from "zod";
import { DIETARY_TAGS, SPICE_LEVELS } from "../constants/enums.js";

export const createCategorySchema = z.object({
  name: z.string().trim().min(1, "Category name is required").max(80),
  description: z.string().trim().max(400).optional().nullable(),
  sortOrder: z.coerce.number().int().min(0).max(10000).default(0),
  isActive: z.boolean().default(true),
});

export const updateCategorySchema = createCategorySchema.partial();

export const reorderCategoriesSchema = z.object({
  orderedIds: z.array(z.string().min(1)).min(1),
});

export const variantInputSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(1).max(80),
  priceDelta: z.coerce.number().min(-10000).max(100000).default(0),
  isDefault: z.boolean().default(false),
  isAvailable: z.boolean().default(true),
  sortOrder: z.coerce.number().int().min(0).default(0),
});

export const modifierOptionInputSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(1).max(80),
  priceDelta: z.coerce.number().min(0).max(100000).default(0),
  isAvailable: z.boolean().default(true),
  sortOrder: z.coerce.number().int().min(0).default(0),
});

export const modifierGroupInputSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(1).max(80),
  isRequired: z.boolean().default(false),
  minSelections: z.coerce.number().int().min(0).max(20).default(0),
  maxSelections: z.coerce.number().int().min(1).max(20).default(1),
  sortOrder: z.coerce.number().int().min(0).default(0),
  options: z.array(modifierOptionInputSchema).min(1),
});

export const createMenuItemSchema = z.object({
  categoryId: z.string().min(1, "Category is required"),
  name: z.string().trim().min(1, "Item name is required").max(120),
  description: z.string().trim().max(1000).optional().nullable(),
  price: z.coerce.number().positive("Price must be greater than 0").max(1000000),
  imageUrl: z.string().trim().max(500).optional().nullable(),
  dietaryTag: z.enum(DIETARY_TAGS).default("VEG"),
  isVeg: z.boolean().default(true),
  isAvailable: z.boolean().default(true),
  isSoldOut: z.boolean().default(false),
  isPopular: z.boolean().default(false),
  prepTimeMinutes: z.coerce.number().int().min(1).max(180).optional().nullable(),
  spiceLevel: z.enum(SPICE_LEVELS).optional().nullable(),
  allergens: z.string().trim().max(300).optional().nullable(),
  ingredients: z.string().trim().max(500).optional().nullable(),
  sortOrder: z.coerce.number().int().min(0).default(0),
  variants: z.array(variantInputSchema).optional(),
  modifierGroups: z.array(modifierGroupInputSchema).optional(),
});

export const updateMenuItemSchema = createMenuItemSchema.partial().extend({
  isArchived: z.boolean().optional(),
});

export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;
export type CreateMenuItemInput = z.infer<typeof createMenuItemSchema>;
export type UpdateMenuItemInput = z.infer<typeof updateMenuItemSchema>;
