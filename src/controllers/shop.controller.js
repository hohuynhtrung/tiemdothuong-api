import crypto from "node:crypto";
import { env } from "../config/env.js";
import * as cart from "../services/cart.service.js";
import * as orders from "../services/order.service.js";
import * as payments from "../services/payment.service.js";
import { parseId } from "../utils/parseId.js";
import { sha256 } from "../utils/token.js";
import { AppError } from "../utils/AppError.js";

export const getCart = async (req, res) =>
  res.json(await cart.getCart(req.user.id));
export const addItem = async (req, res) =>
  res.status(201).json(await cart.addItem(req.user.id, req.body));
export const updateItem = async (req, res) =>
  res.json(
    await cart.updateItem(
      req.user.id,
      parseId(req.params.id),
      req.body.quantity,
    ),
  );
export const removeItem = async (req, res) =>
  res.json(await cart.removeItem(req.user.id, parseId(req.params.id)));

export const preview = async (req, res) =>
  res.json(await orders.quote(req.user.id, req.body));
export const createOrder = async (req, res) =>
  res.status(201).json(await orders.createOrder(req.user.id, req.body));
export const payment = async (req, res) =>
  res.json(await payments.getPayment(req.user.id, req.params.code));

export async function sepayWebhook(req, res) {
  const expected = sha256(`Apikey ${env.SEPAY_API_KEY}`);
  const received = sha256(req.headers.authorization ?? "");
  if (
    !env.SEPAY_API_KEY ||
    !crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(received))
  ) {
    throw new AppError(401, "Sai API key");
  }
  await payments.handleSepay(req.body);
  res.json({ success: true });
}
