import { z } from "zod";

export const contactSchema = z.object({
  fullName: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(120),
  phone: z.string().regex(/^(0\d{9})?$/, "Số điện thoại gồm 10 số"),
  subject: z.string().trim().min(3).max(120),
  message: z.string().trim().min(10).max(2000),
});
