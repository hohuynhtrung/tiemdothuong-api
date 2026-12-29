import { z } from "zod";

const id = z.number().int().positive();
const quantity = z.number().int().min(1).max(99);
const shippingMethod = z.enum(["STANDARD", "EXPRESS"]);
const couponCode = z.string().trim().toUpperCase().max(30).optional();

export const addCartSchema = z.object({ variantId: id, quantity });
export const updateCartSchema = z.object({ quantity });
export const previewSchema = z.object({ shippingMethod, couponCode });
export const orderSchema = z.object({
  addressId: id,
  shippingMethod,
  couponCode,
  paymentMethod: z.enum(["COD", "SEPAY"]),
  note: z.string().trim().max(300).optional(),
});
