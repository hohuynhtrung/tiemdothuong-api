import { Router } from "express";
import * as c from "../controllers/user.controller.js";
import { requireAuth } from "../middlewares/auth.js";
import { uploadImage } from "../middlewares/upload.js";
import { validate } from "../middlewares/validate.js";
import * as s from "../validators/schemas.js";

const router = Router();
router.use(requireAuth);

router.get("/me", c.me);
router.patch("/me", validate(s.profileSchema), c.updateMe);
router.get("/me/counts", c.counts);
router.put("/me/avatar", uploadImage.single("avatar"), c.avatar);
router.put("/me/password", validate(s.changePasswordSchema), c.password);
router.get("/me/addresses", c.listAddresses);
router.post("/me/addresses", validate(s.addressSchema), c.createAddress);
router.put("/me/addresses/:id", validate(s.addressSchema), c.updateAddress);
router.delete("/me/addresses/:id", c.deleteAddress);

export default router;
