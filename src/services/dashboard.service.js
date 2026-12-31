import { prisma } from "../config/prisma.js";

const VN = 7 * 3600_000;

export async function summary() {
  const vn = new Date(Date.now() + VN);
  const today = new Date(
    Date.UTC(vn.getUTCFullYear(), vn.getUTCMonth(), vn.getUTCDate()) - VN,
  );

  const [customers, ordersToday, revenue, statuses, topProducts] =
    await Promise.all([
      prisma.user.count({ where: { role: "USER" } }),
      prisma.order.count({ where: { createdAt: { gte: today } } }),
      prisma.order.aggregate({
        where: { status: "DELIVERED" },
        _sum: { total: true },
      }),
      prisma.order.groupBy({ by: ["status"], _count: true }),
      prisma.$queryRaw`
      SELECT i."productId", MAX(i."productName") AS name,
             SUM(i.quantity)::int AS sold, SUM(i.price * i.quantity)::float8 AS revenue
      FROM "OrderItem" i JOIN "Order" o ON o.id = i."orderId"
      WHERE o.status = 'DELIVERED'
      GROUP BY i."productId"
      ORDER BY sold DESC
      LIMIT 5`,
    ]);

  return {
    cards: { customers, ordersToday, revenue: revenue._sum.total ?? 0 },
    ordersByStatus: statuses.map((s) => ({
      status: s.status,
      count: s._count,
    })),
    topProducts,
  };
}

export async function revenue(range) {
  const vn = new Date(Date.now() + VN);
  const [y, m, d] = [vn.getUTCFullYear(), vn.getUTCMonth(), vn.getUTCDate()];
  const { size, at, format, length } = {
    "1d": {
      size: 24,
      at: (i) => Date.UTC(y, m, d, i),
      format: 'YYYY-MM-DD"T"HH24',
      length: 13,
    },
    "7d": {
      size: 7,
      at: (i) => Date.UTC(y, m, d - 6 + i),
      format: "YYYY-MM-DD",
      length: 10,
    },
    "30d": {
      size: 30,
      at: (i) => Date.UTC(y, m, d - 29 + i),
      format: "YYYY-MM-DD",
      length: 10,
    },
    "12m": {
      size: 12,
      at: (i) => Date.UTC(y, m - 11 + i, 1),
      format: "YYYY-MM",
      length: 7,
    },
  }[range];

  const starts = Array.from({ length: size }, (_, i) => new Date(at(i)));
  const since = new Date(starts[0].getTime() - VN);

  const rows = await prisma.$queryRaw`
    SELECT to_char((h."createdAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Ho_Chi_Minh', ${format}) AS period,
           SUM(o.total)::float8 AS revenue, COUNT(*)::int AS orders
    FROM "OrderStatusHistory" h JOIN "Order" o ON o.id = h."orderId"
    WHERE h.status = 'DELIVERED' AND h."createdAt" >= ${since}
    GROUP BY 1`;

  const found = new Map(rows.map((r) => [r.period, r]));
  return starts.map((s) => {
    const period = s.toISOString().slice(0, length);
    return found.get(period) ?? { period, revenue: 0, orders: 0 };
  });
}
