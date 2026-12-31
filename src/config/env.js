import "dotenv/config";
import { z } from "zod";

const schema = z.object({
  NODE_ENV: z
    .enum(["development", "production", "test"])
    .default("development"),
  PORT: z.coerce.number().default(4000),
  DATABASE_URL: z.string().min(1),
  REDIS_URL: z.string().min(1),
  CLIENT_URL: z.string().url(),
  ADMIN_URL: z.string().url(),
  JWT_ACCESS_SECRET: z.string().min(32),
  JWT_REFRESH_SECRET: z.string().min(32),
  BREVO_API_KEY: z.string().optional(),
  MAIL_FROM: z.string().optional(),
  GOOGLE_CLIENT_ID: z.string().optional(),
  CLOUDINARY_URL: z.string().optional(),
  SEPAY_API_KEY: z.string().optional(),
  SEPAY_BANK: z.string().optional(),
  SEPAY_ACCOUNT: z.string().optional(),
  GEMINI_API_KEY: z.string().optional(),
  GEMINI_MODEL: z.string().default("gemini-3.5-flash-lite"),
  CONTACT_EMAIL: z.string().email().default("tiemdothuong@gmail.com"),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  console.error(
    "Biến môi trường không hợp lệ:",
    parsed.error.flatten().fieldErrors,
  );
  process.exit(1);
}

export const env = parsed.data;
