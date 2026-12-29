import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";

export const sha256 = (v) =>
  crypto.createHash("sha256").update(v).digest("hex");
export const randomToken = () => crypto.randomBytes(32).toString("hex");

export const signAccess = (user) =>
  jwt.sign({ sub: String(user.id), role: user.role }, env.JWT_ACCESS_SECRET, {
    expiresIn: "15m",
  });

export const signRefresh = (user) =>
  jwt.sign(
    { sub: String(user.id), jti: randomToken() },
    env.JWT_REFRESH_SECRET,
    { expiresIn: "7d" },
  );
