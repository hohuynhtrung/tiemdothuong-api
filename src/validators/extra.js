import { z } from "zod";

const page = z.coerce.number().int().min(1).default(1);
const day = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .optional();

export const messageSchema = z.object({
  body: z.string().trim().min(1).max(1000),
  customerId: z.number().int().positive().optional(),
});
export const lowStockSchema = z.object({
  threshold: z.coerce.number().int().min(1).max(100).default(5),
});
export const reviewListSchema = z.object({
  page,
  limit: z.coerce.number().int().min(1).max(50).default(10),
  q: z.string().trim().max(100).optional(),
  rating: z.coerce.number().int().min(1).max(5).optional(),
  hidden: z.enum(["true", "false"]).optional(),
});
export const hideSchema = z.object({ isHidden: z.boolean() });
export const exportSchema = z.object({
  from: day,
  to: day,
  status: z
    .enum(["PENDING", "CONFIRMED", "SHIPPING", "DELIVERED", "CANCELLED"])
    .optional(),
});
