import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { OAuth2Client } from "google-auth-library";
import { env } from "../config/env.js";
import { User, AuthToken, RefreshToken } from "../models/index.js";
import { enqueueMail } from "../queues/mail.queue.js";
import { AppError } from "../utils/AppError.js";
import {
  sha256,
  randomToken,
  signAccess,
  signRefresh,
} from "../utils/token.js";
import { welcomeNewUser } from "./welcome.service.js";

const googleClient = new OAuth2Client();

export const publicUser = ({ passwordHash, googleId, ...user }) => ({
  ...user,
  hasPassword: Boolean(passwordHash),
});

export async function createSession(user) {
  await User.update({
    where: { id: user.id },
    data: { lastLoginAt: new Date() },
  });
  const refreshToken = signRefresh(user);
  await RefreshToken.create({
    data: {
      userId: user.id,
      tokenHash: sha256(refreshToken),
      expiresAt: new Date(Date.now() + 7 * 86400_000),
    },
  });
  return {
    user: publicUser(user),
    accessToken: signAccess(user),
    refreshToken,
  };
}

async function sendTokenMail(user, type) {
  const token = randomToken();
  const isVerify = type === "VERIFY_EMAIL";
  await AuthToken.create({
    data: {
      userId: user.id,
      type,
      tokenHash: sha256(token),
      expiresAt: new Date(Date.now() + (isVerify ? 24 * 60 : 30) * 60_000),
    },
  });
  const link = `${env.CLIENT_URL}/${isVerify ? "verify-email" : "reset-password"}?token=${token}`;
  const subject = isVerify ? "Xác thực email" : "Đặt lại mật khẩu";
  await enqueueMail({
    to: user.email,
    subject,
    html: `<p><a href="${link}">${subject}</a></p><p>${link}</p>`,
  });
}

async function consumeToken(token, type) {
  const where = { tokenHash: sha256(token), type };
  const { count } = await AuthToken.updateMany({
    where: { ...where, usedAt: null, expiresAt: { gt: new Date() } },
    data: { usedAt: new Date() },
  });
  if (!count) throw new AppError(400, "Liên kết không hợp lệ hoặc đã hết hạn");
  return AuthToken.findFirst({ where });
}

export async function register({ email, password, fullName }) {
  if (await User.findUnique({ where: { email } }))
    throw new AppError(409, "Email đã được đăng ký");
  const user = await User.create({
    data: { email, fullName, passwordHash: await bcrypt.hash(password, 12) },
  });
  await welcomeNewUser(user);
  await sendTokenMail(user, "VERIFY_EMAIL");
}

export async function resendVerification(email) {
  const user = await User.findUnique({ where: { email } });
  if (user && !user.emailVerifiedAt) await sendTokenMail(user, "VERIFY_EMAIL");
}

export async function verifyEmail(token) {
  const { userId } = await consumeToken(token, "VERIFY_EMAIL");
  await User.update({
    where: { id: userId },
    data: { emailVerifiedAt: new Date() },
  });
}

export async function login({ email, password }) {
  const user = await User.findUnique({ where: { email } });
  if (
    !user?.passwordHash ||
    !(await bcrypt.compare(password, user.passwordHash))
  ) {
    throw new AppError(401, "Sai email hoặc mật khẩu");
  }
  if (!user.emailVerifiedAt) throw new AppError(403, "Bạn chưa xác thực email");
  return createSession(user);
}

export async function googleLogin(credential) {
  if (!env.GOOGLE_CLIENT_ID)
    throw new AppError(503, "Chưa cấu hình đăng nhập Google");
  let p;
  try {
    const ticket = await googleClient.verifyIdToken({
      idToken: credential,
      audience: env.GOOGLE_CLIENT_ID,
    });
    p = ticket.getPayload();
  } catch {
    throw new AppError(401, "Token Google không hợp lệ");
  }
  if (!p.email_verified)
    throw new AppError(401, "Email Google chưa được xác thực");

  const email = p.email.toLowerCase();
  let user = await User.findFirst({
    where: { OR: [{ googleId: p.sub }, { email }] },
  });
  if (!user) {
    user = await User.create({
      data: {
        email,
        googleId: p.sub,
        fullName: p.name || email,
        avatarUrl: p.picture,
        emailVerifiedAt: new Date(),
      },
    });
  } else if (!user.googleId) {
    user = await User.update({
      where: { id: user.id },
      data: {
        googleId: p.sub,
        emailVerifiedAt: user.emailVerifiedAt ?? new Date(),
        // tài khoản chưa xác thực có thể do người khác tạo: bỏ mật khẩu cũ
        ...(!user.emailVerifiedAt && { passwordHash: null }),
      },
    });
  }
  return createSession(user);
}

export async function refresh(token) {
  const expired = new AppError(401, "Phiên đăng nhập đã hết hạn");
  if (!token) throw expired;
  let payload;
  try {
    payload = jwt.verify(token, env.JWT_REFRESH_SECRET, {
      algorithms: ["HS256"],
    });
  } catch {
    throw expired;
  }
  // xoay vòng: mỗi refresh token chỉ dùng được một lần
  const { count } = await RefreshToken.updateMany({
    where: {
      tokenHash: sha256(token),
      revokedAt: null,
      expiresAt: { gt: new Date() },
    },
    data: { revokedAt: new Date() },
  });
  if (!count) throw expired;
  const user = await User.findUnique({ where: { id: Number(payload.sub) } });
  if (!user) throw expired;
  return createSession(user);
}

export async function logout(token) {
  if (!token) return;
  await RefreshToken.updateMany({
    where: { tokenHash: sha256(token) },
    data: { revokedAt: new Date() },
  });
}

const revokeAll = (userId) =>
  RefreshToken.updateMany({
    where: { userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });

export async function forgotPassword(email) {
  const user = await User.findUnique({ where: { email } });
  if (user) await sendTokenMail(user, "RESET_PASSWORD");
}

export async function resetPassword({ token, password }) {
  const { userId } = await consumeToken(token, "RESET_PASSWORD");
  await User.update({
    where: { id: userId },
    data: {
      passwordHash: await bcrypt.hash(password, 12),
      emailVerifiedAt: new Date(),
    },
  });
  await revokeAll(userId);
}

export async function changePassword(userId, { currentPassword, newPassword }) {
  const user = await User.findUniqueOrThrow({ where: { id: userId } });
  if (!user.passwordHash)
    throw new AppError(
      400,
      'Tài khoản Google: hãy dùng "Quên mật khẩu" để tạo mật khẩu',
    );
  if (!(await bcrypt.compare(currentPassword, user.passwordHash))) {
    throw new AppError(400, "Mật khẩu hiện tại không đúng");
  }
  const updated = await User.update({
    where: { id: userId },
    data: { passwordHash: await bcrypt.hash(newPassword, 12) },
  });
  await revokeAll(userId);
  return createSession(updated);
}
