import { Router } from "express";
import { contact } from "../controllers/contact.controller.js";
import { contactLimiter } from "../middlewares/rateLimit.js";
import { validate } from "../middlewares/validate.js";
import { contactSchema } from "../validators/contact.js";

const router = Router();
router.post("/", contactLimiter, validate(contactSchema), contact);

export default router;
