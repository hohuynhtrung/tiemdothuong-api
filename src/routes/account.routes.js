import { Router } from "express";
import * as c from "../controllers/account.controller.js";
import { requireAuth } from "../middlewares/auth.js";
import { validate } from "../middlewares/validate.js";
import * as s from "../validators/account.js";

const router = Router();

router.get("/products/:slug/reviews", c.productReviews);
router.get("/products/:slug/reviewable", requireAuth, c.reviewable);
router.post("/reviews", requireAuth, validate(s.reviewSchema), c.createReview);

router.get("/orders", requireAuth, c.listOrders);
router.get("/orders/:code", requireAuth, c.orderDetail);
router.post(
  "/orders/:code/cancel",
  requireAuth,
  validate(s.cancelSchema),
  c.cancelOrder,
);

router.get("/wishlist", requireAuth, c.listWishlist);
router.post(
  "/wishlist",
  requireAuth,
  validate(s.wishlistSchema),
  c.addWishlist,
);
router.delete("/wishlist/:productId", requireAuth, c.removeWishlist);

router.get("/notifications", requireAuth, c.listNotifications);
router.patch("/notifications/read-all", requireAuth, c.readAllNotifications);
router.patch("/notifications/:id/read", requireAuth, c.readNotification);

router.get("/recommendations", requireAuth, c.recommendations);

export default router;
