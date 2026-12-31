import { rateLimit } from "express-rate-limit";

const createLimiter = (windowMs, limit, message) =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message },
  });

export const apiLimiter = createLimiter(
  15 * 60 * 1000,
  1000,
  "Quá nhiều yêu cầu, thử lại sau",
);

export const authLimiter = createLimiter(
  15 * 60 * 1000,
  10,
  "Thử quá nhiều lần, đợi 15 phút",
);
export const aiLimiter = createLimiter(
  60 * 1000,
  10,
  "Bạn hỏi AI hơi nhanh, đợi một chút",
);

export const contactLimiter = createLimiter(
  60 * 60 * 1000,
  5,
  "Bạn gửi quá nhiều, thử lại sau 1 giờ",
);
