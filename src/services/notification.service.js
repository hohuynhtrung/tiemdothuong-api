import { prisma } from "../config/prisma.js";
import { paginate } from "../utils/paginate.js";

export async function list(userId, { page, limit }) {
  const [items, total, unread] = await Promise.all([
    prisma.notification.findMany({
      where: { userId },
      orderBy: { id: "desc" },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.notification.count({ where: { userId } }),
    prisma.notification.count({ where: { userId, readAt: null } }),
  ]);
  return { ...paginate(items, total, { page, limit }), unread };
}

// không truyền id thì đánh dấu đọc tất cả
export const markRead = (userId, id) =>
  prisma.notification.updateMany({
    where: { userId, id, readAt: null },
    data: { readAt: new Date() },
  });
