import { prisma } from "../config/prisma.js";
import { paginate } from "../utils/paginate.js";

const select = {
  id: true,
  email: true,
  fullName: true,
  phone: true,
  avatarUrl: true,
  emailVerifiedAt: true,
  createdAt: true,
  lastLoginAt: true,
};

export async function list({ page, limit, q }) {
  const where = {
    role: "USER",
    ...(q && {
      OR: ["email", "fullName", "phone"].map((f) => ({
        [f]: { contains: q, mode: "insensitive" },
      })),
    }),
  };
  const [items, total] = await Promise.all([
    prisma.user.findMany({
      where,
      select: { ...select, _count: { select: { orders: true } } },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.user.count({ where }),
  ]);
  return paginate(items, total, { page, limit });
}

export async function detail(id) {
  const customer = await prisma.user.findFirstOrThrow({
    where: { id, role: "USER" },
    select: {
      ...select,
      addresses: { orderBy: { isDefault: "desc" } },
      orders: { orderBy: { createdAt: "desc" }, take: 10 },
    },
  });
  const spent = await prisma.order.aggregate({
    where: { userId: id, status: "DELIVERED" },
    _sum: { total: true },
  });
  return { ...customer, totalSpent: spent._sum.total ?? 0 };
}

export async function update(id, data) {
  await prisma.user.update({ where: { id, role: "USER" }, data });
  return detail(id);
}
