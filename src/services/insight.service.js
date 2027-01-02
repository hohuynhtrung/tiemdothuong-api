import { prisma } from "../config/prisma.js";

export async function badges({ orders, reviews, customers }) {
  const since = (value) => {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? new Date() : date;
  };
  const [o, r, c] = await Promise.all([
    // đơn mới, đã trả tiền hoặc bị hủy đều tạo thêm lịch sử
    prisma.order.count({
      where: { history: { some: { createdAt: { gt: since(orders) } } } },
    }),
    prisma.review.count({ where: { createdAt: { gt: since(reviews) } } }),
    prisma.user.count({
      where: { role: "USER", createdAt: { gt: since(customers) } },
    }),
  ]);
  return { orders: o, reviews: r, customers: c };
}

export async function productInsight(id) {
  const now = new Date();
  const [product, coupons, sold] = await Promise.all([
    prisma.product.findUniqueOrThrow({
      where: { id },
      include: {
        brand: true,
        category: true,
        images: { orderBy: { position: "asc" } },
        variants: { where: { isActive: true }, orderBy: { id: "asc" } },
        flashSales: {
          where: { flashSale: { startsAt: { lte: now }, endsAt: { gt: now } } },
          include: { flashSale: true },
        },
      },
    }),
    prisma.coupon.findMany({
      where: { isActive: true, startsAt: { lte: now }, expiresAt: { gt: now } },
    }),
    prisma.orderItem.findMany({
      where: {
        productId: id,
        order: {
          status: { not: "CANCELLED" },
          NOT: { paymentMethod: "SEPAY", paymentStatus: "UNPAID" },
        },
      },
      include: { order: { include: { user: true } } },
    }),
  ]);

  const buyers = new Map();
  for (const { quantity, order } of sold) {
    const { user } = order;
    const row = buyers.get(user.id) ?? {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      phone: user.phone ?? order.shippingAddress.phone,
      quantity: 0,
    };
    row.quantity += quantity;
    buyers.set(user.id, row);
  }

  return {
    product,
    coupons: coupons.filter((c) => c.usedCount < c.usageLimit),
    buyers: [...buyers.values()],
  };
}
