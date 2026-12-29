import { Router } from "express";
import * as c from "../controllers/shop.controller.js";
import { requireAuth } from "../middlewares/auth.js";
import { validate } from "../middlewares/validate.js";
import * as s from "../validators/shop.js";

const router = Router();

router.post("/payments/sepay/webhook", c.sepayWebhook);

router.get("/cart", requireAuth, c.getCart);
router.post("/cart", requireAuth, validate(s.addCartSchema), c.addItem);
router.patch(
  "/cart/:id",
  requireAuth,
  validate(s.updateCartSchema),
  c.updateItem,
);
router.delete("/cart/:id", requireAuth, c.removeItem);

router.post(
  "/checkout/preview",
  requireAuth,
  validate(s.previewSchema),
  c.preview,
);
router.post("/orders", requireAuth, validate(s.orderSchema), c.createOrder);
router.get("/orders/:code/payment", requireAuth, c.payment);

export default router;
