import * as chat from "../services/chat.service.js";
import * as report from "../services/report.service.js";
import * as s from "../validators/extra.js";
import { revenueSchema } from "../validators/admin.js";
import { parseId } from "../utils/parseId.js";

export const myMessages = async (req, res) =>
  res.json(await chat.history(req.user.id));
export async function readMine(req, res) {
  await chat.markRead(req.user.id, false);
  res.status(204).end();
}
export const conversations = async (req, res) =>
  res.json(await chat.conversations());
export const unread = async (req, res) => res.json(await chat.unreadForAdmin());
export const thread = async (req, res) =>
  res.json(await chat.history(parseId(req.params.userId)));
export async function readThread(req, res) {
  await chat.markRead(parseId(req.params.userId), true);
  res.status(204).end();
}

export const lowStock = async (req, res) =>
  res.json(await report.lowStock(s.lowStockSchema.parse(req.query).threshold));
export const reviews = async (req, res) =>
  res.json(await report.listReviews(s.reviewListSchema.parse(req.query)));
export const hideReview = async (req, res) =>
  res.json(
    await report.setReviewHidden(parseId(req.params.id), req.body.isHidden),
  );

async function sendExcel(res, workbook, filename) {
  res.attachment(filename);
  await workbook.xlsx.write(res);
  res.end();
}
export const exportOrders = async (req, res) =>
  sendExcel(
    res,
    await report.ordersWorkbook(s.exportSchema.parse(req.query)),
    "don-hang.xlsx",
  );
export const exportRevenue = async (req, res) =>
  sendExcel(
    res,
    await report.revenueWorkbook(revenueSchema.parse(req.query).range),
    "doanh-thu.xlsx",
  );
