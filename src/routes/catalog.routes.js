import { Router } from "express";
import * as catalog from "../controllers/catalog.controller.js";
import * as product from "../controllers/product.controller.js";

const router = Router();

router.get("/home", product.home);
router.get("/categories", catalog.categories);
router.get("/brands", catalog.brands);
router.get("/products", product.list);
router.get("/products/:slug", product.detail);

export default router;
