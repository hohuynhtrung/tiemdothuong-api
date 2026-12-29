import { Router } from "express";
import { prisma } from "../config/prisma.js";
import authRoutes from "./auth.routes.js";
import userRoutes from "./user.routes.js";
import catalogRoutes from "./catalog.routes.js";
import adminRoutes from "./admin.routes.js";
import shopRoutes from "./shop.routes.js";

const router = Router();

router.get("/health", async (req, res) => {
  await prisma.$queryRaw`SELECT 1`;
  res.json({ status: "ok" });
});

router.use("/auth", authRoutes);
router.use("/users", userRoutes);
router.use("/admin", adminRoutes);
router.use("/", catalogRoutes);
router.use("/", shopRoutes);
export default router;
