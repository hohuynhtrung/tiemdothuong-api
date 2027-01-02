import { Router } from "express";
import * as catalog from "../controllers/catalog.controller.js";
import * as product from "../controllers/product.controller.js";
import * as ai from "../controllers/ai.controller.js";
import * as c from "../controllers/adminOps.controller.js";
import { requireAuth, requireRole } from "../middlewares/auth.js";
import { uploadImage, uploadImages } from "../middlewares/upload.js";
import { validate } from "../middlewares/validate.js";
import * as s from "../validators/catalog.js";
import opsRoutes from "./adminOps.routes.js";
import { aiLimiter } from "../middlewares/rateLimit.js";
import { descriptionSchema } from "../validators/ai.js";
import extraRoutes from "./adminExtra.routes.js";

const router = Router();
router.use(requireAuth, requireRole("ADMIN"));

router.post("/categories", validate(s.categorySchema), catalog.createCategory);
router.put(
  "/categories/:id",
  validate(s.categorySchema),
  catalog.updateCategory,
);
router.delete("/categories/:id", catalog.deleteCategory);
router.put(
  "/categories/:id/image",
  uploadImage.single("image"),
  catalog.categoryImage,
);

router.post("/brands", validate(s.brandSchema), catalog.createBrand);
router.put("/brands/:id", validate(s.brandSchema), catalog.updateBrand);
router.delete("/brands/:id", catalog.deleteBrand);
router.put("/brands/:id/logo", uploadImage.single("image"), catalog.brandLogo);

router.get("/products", product.adminList);
router.get("/products/:id", product.adminDetail);
router.patch("/products/:id/restore", product.restore);
router.post("/products", validate(s.productSchema), product.create);
router.put("/products/:id", validate(s.productSchema), product.update);
router.delete("/products/:id", product.remove);
router.post(
  "/products/:id/images",
  uploadImages.array("images", 6),
  product.addImages,
);
router.delete("/products/:id/images/:imageId", product.removeImage);
router.use(opsRoutes);

router.post(
  "/ai/description",
  aiLimiter,
  validate(descriptionSchema),
  ai.description,
);

router.get("/coupons/:id", c.couponDetail);

router.use(extraRoutes);

export default router;
