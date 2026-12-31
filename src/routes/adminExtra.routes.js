import { Router } from "express";
import * as c from "../controllers/extra.controller.js";
import { validate } from "../middlewares/validate.js";
import { hideSchema } from "../validators/extra.js";

const router = Router(); // nằm trong admin.routes nên đã kiểm tra quyền
router.get("/chat/unread", c.unread);
router.get("/chat/conversations", c.conversations);
router.get("/chat/conversations/:userId/messages", c.thread);
router.patch("/chat/conversations/:userId/read", c.readThread);
router.get("/dashboard/low-stock", c.lowStock);
router.get("/reviews", c.reviews);
router.patch("/reviews/:id", validate(hideSchema), c.hideReview);
router.get("/export/orders", c.exportOrders);
router.get("/export/revenue", c.exportRevenue);

export default router;
