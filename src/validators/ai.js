import { z } from "zod";

export const chatSchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().trim().min(1).max(1000),
      }),
    )
    .min(1)
    .max(10)
    .refine(
      (m) => m.at(-1)?.role === "user",
      "Tin nhắn cuối phải của người dùng",
    ),
});

export const descriptionSchema = z.object({
  name: z.string().trim().min(2).max(150),
  specs: z.record(z.string().max(200)).default({}),
});
