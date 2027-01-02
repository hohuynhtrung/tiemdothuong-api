import * as orders from "../services/myOrder.service.js";
import * as reviews from "../services/review.service.js";
import * as wishlist from "../services/wishlist.service.js";
import * as notifications from "../services/notification.service.js";
import * as s from "../validators/account.js";
import * as products from "../services/product.service.js";
import { parseId } from "../utils/parseId.js";

export const listOrders = async (req, res) =>
  res.json(await orders.list(req.user.id, s.orderListSchema.parse(req.query)));
export const orderDetail = async (req, res) =>
  res.json(await orders.detail(req.user.id, req.params.code));
export const cancelOrder = async (req, res) =>
  res.json(await orders.cancel(req.user.id, req.params.code, req.body.reason));

export const productReviews = async (req, res) =>
  res.json(
    await reviews.listByProduct(req.params.slug, s.pageSchema.parse(req.query)),
  );
export const createReview = async (req, res) =>
  res.status(201).json(await reviews.create(req.user.id, req.body));

export const listWishlist = async (req, res) =>
  res.json(await wishlist.list(req.user.id));
export async function addWishlist(req, res) {
  await wishlist.add(req.user.id, req.body.productId);
  res.status(201).json({ message: "Đã thêm vào yêu thích" });
}
export async function removeWishlist(req, res) {
  await wishlist.remove(req.user.id, parseId(req.params.productId));
  res.status(204).end();
}

export const listNotifications = async (req, res) =>
  res.json(
    await notifications.list(req.user.id, s.pageSchema.parse(req.query)),
  );
export async function readNotification(req, res) {
  await notifications.markRead(req.user.id, parseId(req.params.id));
  res.status(204).end();
}
export async function readAllNotifications(req, res) {
  await notifications.markRead(req.user.id);
  res.status(204).end();
}

export const recommendations = async (req, res) => {
  const source = req.query.source === "cart" ? "cart" : "wishlist";
  res.json(await products.recommend(req.user.id, source));
};

export const reviewable = async (req, res) =>
  res.json(await reviews.reviewable(req.user.id, req.params.slug));
