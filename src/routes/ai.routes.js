import { Router } from "express";
import * as c from "../controllers/ai.controller.js";
import { aiLimiter } from "../middlewares/rateLimit.js";
import { validate } from "../middlewares/validate.js";
import { chatSchema } from "../validators/ai.js";

const router = Router();

router.post("/chat", aiLimiter, validate(chatSchema), c.chat);

export default router;
