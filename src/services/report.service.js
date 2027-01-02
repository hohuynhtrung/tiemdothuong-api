import ExcelJS from "exceljs";
import { prisma } from "../config/prisma.js";
import { paginate } from "../utils/paginate.js";
import { revenue } from "./dashboard.service.js";

export async function lowStock(threshold) {
  const where = {
    isActive: true,
    stock: { lte: threshold },
    product: { isActive: true },
  };
  const [items, total] = await Promise.all([
    prisma.variant.findMany({
      where,
      include: { product: { select: { id: true, name: true } } },
      orderBy: { stock: "asc" },
      take: 20,
    }),
    prisma.variant.count({ where }),
  ]);
  return { items, total };
}

export async function listReviews({ page, limit, q, rating, hidden }) {
  const where = {
    ...(rating && { rating }),
    ...(hidden && { isHidden: hidden === "true" }),
    ...(q && {
      OR: [
        { comment: { contains: q, mode: "insensitive" } },
        { product: { name: { contains: q, mode: "insensitive" } } },
        { user: { fullName: { contains: q, mode: "insensitive" } } },
      ],
    }),
  };
  const [items, total] = await Promise.all([
    prisma.review.findMany({
      where,
      include: {
        user: { select: { fullName: true, email: true } },
        product: { select: { name: true } },
      },
      orderBy: { id: "desc" },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.review.count({ where }),
  ]);
  return paginate(items, total, { page, limit });
}

export function setReviewHidden(id, isHidden) {
  return prisma.$transaction(async (tx) => {
    const review = await tx.review.update({
      where: { id },
      data: { isHidden },
    });
    const stats = await tx.review.aggregate({
      where: { productId: review.productId, isHidden: false },
      _avg: { rating: true },
      _count: true,
    });
    await tx.product.update({
      where: { id: review.productId },
      data: { ratingAvg: stats._avg.rating ?? 0, ratingCount: stats._count },
    });
    return review;
  });
}

function sheet(name, columns, rows) {
  const workbook = new ExcelJS.Workbook();
  const ws = workbook.addWorksheet(name);
  ws.columns = columns.map(([header, key, width]) => ({ header, key, width }));
  ws.addRows(rows);
  ws.getRow(1).font = { bold: true };
  return workbook;
}

export async function ordersWorkbook({ from, to, status }) {
  const createdAt = {
    ...(from && { gte: new Date(`${from}T00:00:00+07:00`) }),
    ...(to && { lte: new Date(`${to}T23:59:59.999+07:00`) }),
  };
  const orders = await prisma.order.findMany({
    where: { createdAt, ...(status && { status }) },
    include: { user: true, items: true },
    orderBy: { createdAt: "desc" },
    take: 5000,
  });
  return sheet(
    "Đơn hàng",
    [
      ["Mã đơn", "code", 18],
      ["Ngày đặt", "date", 22],
      ["Khách", "name", 24],
      ["Email", "email", 28],
      ["Sản phẩm", "items", 50],
      ["Trạng thái", "status", 14],
      ["Thanh toán", "payment", 20],
      ["Tổng (đ)", "total", 14],
    ],
    orders.map((o) => ({
      code: o.code,
      date: o.createdAt.toLocaleString("vi-VN", {
        timeZone: "Asia/Ho_Chi_Minh",
      }),
      name: o.user.fullName,
      email: o.user.email,
      items: o.items
        .map((i) => `${i.productName} (${i.color}, ${i.size}) x${i.quantity}`)
        .join("; "),
      status: o.status,
      payment: `${o.paymentMethod} - ${o.paymentStatus}`,
      total: o.total,
    })),
  );
}

export async function revenueWorkbook(range) {
  return sheet(
    "Doanh thu",
    [
      ["Thời gian", "period", 20],
      ["Số đơn", "orders", 12],
      ["Doanh thu (đ)", "revenue", 18],
    ],
    await revenue(range),
  );
}
