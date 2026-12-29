import { prisma } from "../config/prisma.js";
import { AppError } from "../utils/AppError.js";
import { paginate } from "../utils/paginate.js";
import { cancelOrder } from "./order.service.js";

const NEXT = {
  PENDING: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["SHIPPING", "CANCELLED"],
  SHIPPING: ["DELIVERED", "CANCELLED"],
  DELIVERED: [],
  CANCELLED: [],
};
const LABEL = {
  CONFIRMED: "đã được xác nhận",
  SHIPPING: "đang được giao",
  DELIVERED: "đã giao thành công",
  CANCELLED: "đã bị hủy",
};
const userSelect = {
  select: { id: true, fullName: true, email: true, phone: true },
};

export async function list({ page, limit, q, status, paymentMethod }) {
  const where = {
    ...(status && { status }),
    ...(paymentMethod && { paymentMethod }),
    ...(q && {
      OR: [
        { code: { contains: q, mode: "insensitive" } },
        { user: { email: { contains: q, mode: "insensitive" } } },
        { user: { fullName: { contains: q, mode: "insensitive" } } },
      ],
    }),
  };
  const [items, total] = await Promise.all([
    prisma.order.findMany({
      where,
      include: { user: userSelect },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.order.count({ where }),
  ]);
  return paginate(items, total, { page, limit });
}

export async function detail(code) {
  const order = await prisma.order.findUnique({
    where: { code },
    include: {
      user: userSelect,
      items: true,
      history: { orderBy: { id: "asc" } },
      payments: true,
    },
  });
  if (!order) throw new AppError(404, "Không tìm thấy đơn hàng");
  return { ...order, nextStatuses: NEXT[order.status] };
}

export async function changeStatus(code, { status, note }) {
  const order = await detail(code);
  if (!NEXT[order.status].includes(status)) {
    throw new AppError(
      409,
      `Không thể chuyển từ ${order.status} sang ${status}`,
    );
  }
  if (
    status !== "CANCELLED" &&
    order.paymentMethod === "SEPAY" &&
    order.paymentStatus !== "PAID"
  ) {
    throw new AppError(409, "Đơn SePay chưa thanh toán");
  }

  const notification = {
    userId: order.userId,
    title: "Cập nhật đơn hàng",
    body: `Đơn ${code} ${LABEL[status]}`,
    link: `/orders/${code}`,
  };

  if (status === "CANCELLED") {
    const ok = await cancelOrder(
      order.id,
      { status: order.status },
      note || "Shop hủy đơn",
    );
    if (!ok) throw new AppError(409, "Đơn vừa được cập nhật, hãy tải lại");
    await prisma.order.updateMany({
      where: { id: order.id, paymentStatus: "PAID" },
      data: { adminNote: "Đơn đã hủy sau khi thanh toán, cần hoàn tiền" },
    });
    await prisma.notification.create({ data: notification });
  } else {
    await prisma.$transaction(async (tx) => {
      const { count } = await tx.order.updateMany({
        where: { id: order.id, status: order.status },
        data: {
          status,
          ...(status === "DELIVERED" && { paymentStatus: "PAID" }),
        },
      });
      if (!count) throw new AppError(409, "Đơn vừa được cập nhật, hãy tải lại");

      if (status === "DELIVERED") {
        for (const item of order.items) {
          await tx.product.updateMany({
            where: { id: item.productId },
            data: { soldCount: { increment: item.quantity } },
          });
        }
      }
      await tx.orderStatusHistory.create({
        data: { orderId: order.id, status, note },
      });
      await tx.notification.create({ data: notification });
    });
  }
  return detail(code);
}

export async function setNote(code, adminNote) {
  await prisma.order.update({ where: { code }, data: { adminNote } });
  return detail(code);
}

export async function markRefunded(code) {
  const { count } = await prisma.order.updateMany({
    where: { code, status: "CANCELLED", paymentStatus: "PAID" },
    data: { paymentStatus: "REFUNDED" },
  });
  if (!count)
    throw new AppError(409, "Chỉ hoàn tiền cho đơn đã hủy và đã thanh toán");
  return detail(code);
}
