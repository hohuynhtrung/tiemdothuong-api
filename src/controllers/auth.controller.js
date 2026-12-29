import { env } from "../config/env.js";
import * as auth from "../services/auth.service.js";

// web và admin dùng cookie riêng để không ghi đè phiên của nhau
const cookieName = (req) =>
  req.headers.origin === env.ADMIN_URL ? "rt_admin" : "rt_web";
const isProd = env.NODE_ENV === "production";
const cookieOptions = {
  httpOnly: true,
  secure: isProd,
  sameSite: isProd ? "none" : "lax",
  path: "/api/v1/auth",
};

export function sendSession(req, res, { refreshToken, ...body }) {
  res.cookie(cookieName(req), refreshToken, {
    ...cookieOptions,
    maxAge: 7 * 86400_000,
  });
  res.json(body);
}

export async function register(req, res) {
  await auth.register(req.body);
  res
    .status(201)
    .json({ message: "Đăng ký thành công, hãy kiểm tra email để xác thực" });
}
export async function verifyEmail(req, res) {
  await auth.verifyEmail(req.body.token);
  res.json({ message: "Xác thực email thành công" });
}
export async function resend(req, res) {
  await auth.resendVerification(req.body.email);
  res.json({ message: "Nếu email cần xác thực, liên kết đã được gửi" });
}
export async function login(req, res) {
  sendSession(req, res, await auth.login(req.body));
}
export async function google(req, res) {
  sendSession(req, res, await auth.googleLogin(req.body.credential));
}
export async function refresh(req, res) {
  sendSession(req, res, await auth.refresh(req.cookies[cookieName(req)]));
}
export async function logout(req, res) {
  await auth.logout(req.cookies[cookieName(req)]);
  res.clearCookie(cookieName(req), cookieOptions);
  res.json({ message: "Đã đăng xuất" });
}
export async function forgot(req, res) {
  await auth.forgotPassword(req.body.email);
  res.json({ message: "Nếu email tồn tại, liên kết đặt lại đã được gửi" });
}
export async function reset(req, res) {
  await auth.resetPassword(req.body);
  res.json({ message: "Đặt lại mật khẩu thành công" });
}
