import { z } from "zod";

const text = z.string().trim().min(1).max(150);
const id = z.number().int().positive();
const page = z.coerce.number().int().min(1).default(1);

export const categorySchema = z.object({
  name: text,
  parentId: id.nullable().optional(),
});
export const brandSchema = z.object({ name: text });

const variantSchema = z.object({
  sku: text,
  size: text,
  color: text,
  price: z.number().int().positive(),
  compareAtPrice: z.number().int().positive().nullable().optional(),
  stock: z.number().int().min(0),
});

export const productSchema = z.object({
  name: text,
  description: z.string().trim().min(10).max(5000),
  specs: z.record(z.string()).optional(),
  categoryId: id,
  brandId: id,
  isFeatured: z.boolean().default(false),
  isActive: z.boolean().default(true),
  variants: z
    .array(variantSchema)
    .min(1)
    .max(100)
    .refine(
      (list) =>
        new Set(list.map((v) => `${v.size}|${v.color}`)).size === list.length,
      "Trùng size và màu",
    ),
});

export const listQuerySchema = z.object({
  page,
  limit: z.coerce.number().int().min(1).max(48).default(12),
  q: z.string().trim().max(100).optional(),
  category: z.string().optional(),
  brand: z.string().optional(), // nhiều brand: thuong,abc
  minPrice: z.coerce.number().int().min(0).optional(),
  maxPrice: z.coerce.number().int().min(0).optional(),
  rating: z.coerce.number().min(0).max(5).optional(),
  sort: z
    .enum(["newest", "price_asc", "price_desc", "best_selling", "rating"])
    .default("newest"),
});
