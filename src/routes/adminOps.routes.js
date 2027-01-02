import { Router } from "express";
import * as c from "../controllers/adminOps.controller.js";
import { validate } from "../middlewares/validate.js";
import * as s from "../validators/admin.js";
import { addressSchema, profileSchema } from "../validators/schemas.js";

// được gắn bên trong admin.routes nên đã có kiểm tra quyền ADMIN
const router = Router();

router.get("/dashboard/summary", c.summary);
router.get("/dashboard/revenue", c.revenue);

router.get("/orders", c.listOrders);
router.get("/orders/:code", c.orderDetail);
router.patch("/orders/:code/status", validate(s.statusSchema), c.changeStatus);
router.patch("/orders/:code/note", validate(s.noteSchema), c.setNote);
router.patch("/orders/:code/refund", c.refund);

router.get("/customers", c.listCustomers);
router.get("/customers/:id", c.customerDetail);
router.patch("/customers/:id", validate(profileSchema), c.updateCustomer);
router.post(
  "/customers/:id/addresses",
  validate(addressSchema),
  c.createAddress,
);
router.put(
  "/customers/:id/addresses/:addressId",
  validate(addressSchema),
  c.updateAddress,
);
router.delete("/customers/:id/addresses/:addressId", c.deleteAddress);

router.get("/coupons", c.listCoupons);
router.post("/coupons", validate(s.couponSchema), c.createCoupon);
router.put("/coupons/:id", validate(s.couponSchema), c.updateCoupon);
router.delete("/coupons/:id", c.deleteCoupon);
router.get("/badges", c.badges);
router.get("/products/:id/insight", c.productInsight);

router.get("/flash-sales", c.listFlashSales);
router.post("/flash-sales", validate(s.flashSaleSchema), c.createFlashSale);
router.put("/flash-sales/:id", validate(s.flashSaleSchema), c.updateFlashSale);
router.delete("/flash-sales/:id", c.deleteFlashSale);

export default router;
