import * as orders from "../services/adminOrder.service.js";
import * as customers from "../services/customer.service.js";
import * as addresses from "../services/address.service.js";
import * as promo from "../services/promotion.service.js";
import * as dashboard from "../services/dashboard.service.js";
import * as s from "../validators/admin.js";
import * as insight from "../services/insight.service.js";
import { parseId } from "../utils/parseId.js";

const json =
  (fn, status = 200) =>
  async (req, res) =>
    res.status(status).json(await fn(req));
const empty = (fn) => async (req, res) => {
  await fn(req);
  res.status(204).end();
};
const id = (req) => parseId(req.params.id);
const addressId = (req) => parseId(req.params.addressId);

export const summary = json(() => dashboard.summary());

export const revenue = json((req) =>
  dashboard.revenue(s.revenueSchema.parse(req.query).range),
);

export const listOrders = json((req) =>
  orders.list(s.orderListSchema.parse(req.query)),
);

export const orderDetail = json((req) => orders.detail(req.params.code));

export const changeStatus = json((req) =>
  orders.changeStatus(req.params.code, req.body),
);

export const setNote = json((req) =>
  orders.setNote(req.params.code, req.body.adminNote),
);

export const refund = json((req) => orders.markRefunded(req.params.code));

export const listCustomers = json((req) =>
  customers.list(s.listSchema.parse(req.query)),
);

export const customerDetail = json((req) => customers.detail(id(req)));

export const updateCustomer = json((req) =>
  customers.update(id(req), req.body),
);

export const createAddress = json(
  (req) => addresses.create(id(req), req.body),
  201,
);

export const updateAddress = json((req) =>
  addresses.update(id(req), addressId(req), req.body),
);

export const deleteAddress = empty((req) =>
  addresses.remove(id(req), addressId(req)),
);

export const listCoupons = json((req) =>
  promo.listCoupons(s.listSchema.parse(req.query)),
);
export const createCoupon = json((req) => promo.createCoupon(req.body), 201);

export const updateCoupon = json((req) =>
  promo.updateCoupon(id(req), req.body),
);

export const deleteCoupon = empty((req) => promo.deleteCoupon(id(req)));

export const listFlashSales = json(() => promo.listFlashSales());

export const createFlashSale = json(
  (req) => promo.createFlashSale(req.body),
  201,
);

export const updateFlashSale = json((req) =>
  promo.updateFlashSale(id(req), req.body),
);
export const deleteFlashSale = empty((req) => promo.deleteFlashSale(id(req)));

export const couponDetail = json((req) => promo.couponDetail(id(req)));

export const badges = json((req) => insight.badges(req.query));

export const productInsight = json((req) => insight.productInsight(id(req)));
