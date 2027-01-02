import { z } from "zod";

const page = z.coerce.number().int().min(1).default(1);
const limit = z.coerce.number().int().min(1).max(100).default(10);
const q = z.string().trim().max(100).optional();
const id = z.number().int().positive();
const money = z.number().int().positive();
const status = z.enum([
  "PENDING",
  "CONFIRMED",
  "SHIPPING",
  "DELIVERED",
  "CANCELLED",
]);

export const listSchema = z.object({ page, limit, q });
export const orderListSchema = z.object({
  page,
  limit,
  q,
  status: status.optional(),
  paymentMethod: z.enum(["COD", "SEPAY"]).optional(),
});
export const statusSchema = z.object({
  status,
  note: z.string().trim().max(300).optional(),
});
export const noteSchema = z.object({ adminNote: z.string().trim().max(500) });
export const revenueSchema = z.object({
  range: z.enum(["1d", "7d", "30d", "12m"]).default("30d"),
});

export const couponSchema = z
  .object({
    code: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9]{3,30}$/, "Chỉ gồm chữ và số"),
    type: z.enum(["PERCENT", "FIXED"]),
    value: money,
    maxDiscount: money.nullable().optional(),
    minOrder: z.number().int().min(0).default(0),
    usageLimit: money,
    perUserLimit: money.default(1),
    startsAt: z.coerce.date(),
    expiresAt: z.coerce.date(),
    isActive: z.boolean().default(true),
    isPrivate: z.boolean().default(false),
    userIds: z.array(id).max(500).default([]),
    newUserOnly: z.boolean().default(false),
  })
  .refine((c) => c.type !== "PERCENT" || c.value <= 100, {
    message: "Tối đa 100%",
    path: ["value"],
  })
  .refine((c) => c.expiresAt > c.startsAt, {
    message: "Phải sau ngày bắt đầu",
    path: ["expiresAt"],
  });

export const flashSaleSchema = z
  .object({
    name: z.string().trim().min(2).max(100),
    startsAt: z.coerce.date(),
    endsAt: z.coerce.date(),
    items: z
      .array(z.object({ productId: id, salePrice: money, quantity: money }))
      .min(1)
      .refine(
        (list) => new Set(list.map((i) => i.productId)).size === list.length,
        "Trùng sản phẩm",
      ),
  })
  .refine((s) => s.endsAt > s.startsAt, {
    message: "Phải sau lúc bắt đầu",
    path: ["endsAt"],
  });
