import { z } from "zod";

const email = z.string().trim().toLowerCase().email("Email không hợp lệ");
const password = z
  .string()
  .min(8, "Tối thiểu 8 ký tự")
  .max(72)
  .regex(/[A-Za-z]/, "Cần có chữ cái")
  .regex(/\d/, "Cần có chữ số");
const phone = z.string().regex(/^0\d{9}$/, "Số điện thoại không hợp lệ");
const fullName = z.string().trim().min(2).max(80);
const token = z.string().length(64);

export const registerSchema = z.object({ email, password, fullName });
export const loginSchema = z.object({
  email,
  password: z.string().min(1).max(72),
});
export const emailSchema = z.object({ email });
export const tokenSchema = z.object({ token });
export const resetSchema = z.object({ token, password });
export const googleSchema = z.object({ credential: z.string().min(1) });
export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(72),
  newPassword: password,
});
export const profileSchema = z.object({
  fullName,
  phone: phone.nullable().optional(),
});
export const addressSchema = z.object({
  recipient: fullName,
  phone,
  province: z.string().trim().min(1),
  district: z.string().trim().nullable().optional(),
  ward: z.string().trim().min(1),
  street: z.string().trim().min(3),
  isDefault: z.boolean().default(false),
});
