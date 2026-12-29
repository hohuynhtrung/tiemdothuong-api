import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { AppError } from "../utils/AppError.js";

export function requireAuth(req, res, next) {
  const [type, token] = (req.headers.authorization || "").split(" ");
  if (type !== "Bearer" || !token)
    return next(new AppError(401, "Bạn chưa đăng nhập"));
  try {
    const payload = jwt.verify(token, env.JWT_ACCESS_SECRET, {
      algorithms: ["HS256"],
    });
    req.user = { id: Number(payload.sub), role: payload.role };
    next();
  } catch {
    next(new AppError(401, "Token không hợp lệ hoặc đã hết hạn"));
  }
}

export const requireRole =
  (...roles) =>
  (req, res, next) =>
    roles.includes(req.user.role)
      ? next()
      : next(new AppError(403, "Bạn không có quyền"));

// Chống CSRF cho các endpoint dùng cookie
export function checkOrigin(req, res, next) {
  const { origin } = req.headers;
  if (origin && ![env.CLIENT_URL, env.ADMIN_URL].includes(origin)) {
    return next(new AppError(403, "Origin không được phép"));
  }
  next();
}
