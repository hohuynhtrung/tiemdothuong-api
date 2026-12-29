import { prisma } from "../config/prisma.js";
import { AppError } from "../utils/AppError.js";
import { paginate } from "../utils/paginate.js";
import { cancelOrder } from "./order.service.js";

const CANCELLABLE = ["PENDING", "CONFIRMED"];

export async function list(userId, { page, limit, status }) {
  const where = { userId, ...(status && { status }) };
  const [items, total] = await Promise.all([
    prisma.order.findMany({
      where,
      include: { items: true },
      omit: undefined,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.order.count({ where }),
  ]);
  return paginate(
    items.map(({ adminNote, ...o }) => o),
    total,
    { page, limit },
  );
}

export async function detail(userId, code) {
  const order = await prisma.order.findFirst({
    where: { code, userId },
    include: {
      items: { include: { review: { select: { id: true, rating: true } } } },
      history: { orderBy: { id: "asc" } },
    },
  });
  if (!order) throw new AppError(404, "Không tìm thấy đơn hàng");

  const { adminNote, items, ...rest } = order;
  return {
    ...rest,
    canCancel: CANCELLABLE.includes(order.status),
    items: items.map((i) => ({
      ...i,
      canReview: order.status === "DELIVERED" && !i.review,
    })),
  };
}

export async function cancel(userId, code, reason) {
  const order = await prisma.order.findFirst({ where: { code, userId } });
  if (!order) throw new AppError(404, "Không tìm thấy đơn hàng");

  const ok = await cancelOrder(
    order.id,
    { userId, status: { in: CANCELLABLE } },
    reason || "Khách hủy đơn",
  );
  if (!ok)
    throw new AppError(409, "Chỉ hủy được đơn đang chờ hoặc đã xác nhận");

  // đơn đã trả tiền thì đánh dấu để admin hoàn tiền
  await prisma.order.updateMany({
    where: { id: order.id, paymentStatus: "PAID" },
    data: { adminNote: "Khách hủy đơn đã thanh toán, cần hoàn tiền" },
  });
  return detail(userId, code);
}
