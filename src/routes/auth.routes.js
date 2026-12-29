import { Router } from "express";
import * as c from "../controllers/auth.controller.js";
import { checkOrigin } from "../middlewares/auth.js";
import { authLimiter } from "../middlewares/rateLimit.js";
import { validate } from "../middlewares/validate.js";
import * as s from "../validators/schemas.js";

const router = Router();

router.post("/register", authLimiter, validate(s.registerSchema), c.register);
router.post(
  "/verify-email",
  authLimiter,
  validate(s.tokenSchema),
  c.verifyEmail,
);
router.post(
  "/resend-verification",
  authLimiter,
  validate(s.emailSchema),
  c.resend,
);
router.post(
  "/login",
  authLimiter,
  checkOrigin,
  validate(s.loginSchema),
  c.login,
);
router.post(
  "/google",
  authLimiter,
  checkOrigin,
  validate(s.googleSchema),
  c.google,
);
router.post("/forgot-password", authLimiter, validate(s.emailSchema), c.forgot);
router.post("/reset-password", authLimiter, validate(s.resetSchema), c.reset);
router.post("/refresh", checkOrigin, c.refresh);
router.post("/logout", checkOrigin, c.logout);

export default router;
