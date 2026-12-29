import { z } from "zod";

const page = z.coerce.number().int().min(1).default(1);
const limit = z.coerce.number().int().min(1).max(50).default(10);

export const pageSchema = z.object({ page, limit });
export const orderListSchema = z.object({
  page,
  limit,
  status: z
    .enum(["PENDING", "CONFIRMED", "SHIPPING", "DELIVERED", "CANCELLED"])
    .optional(),
});
export const cancelSchema = z.object({
  reason: z.string().trim().max(200).optional(),
});
export const reviewSchema = z.object({
  orderItemId: z.number().int().positive(),
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().max(1000).optional(),
});
export const wishlistSchema = z.object({
  productId: z.number().int().positive(),
});
