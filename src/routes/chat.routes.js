import { Router } from "express";
import * as c from "../controllers/extra.controller.js";
import { requireAuth } from "../middlewares/auth.js";

const router = Router();
router.use(requireAuth);
router.get("/messages", c.myMessages);
router.patch("/read", c.readMine);

export default router;
