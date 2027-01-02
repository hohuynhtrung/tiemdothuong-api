import { prisma } from "../config/prisma.js";
import { AppError } from "../utils/AppError.js";

export async function history(customerId) {
  const rows = await prisma.chatMessage.findMany({
    where: { customerId },
    orderBy: { id: "desc" },
    take: 100,
  });
  return rows.reverse();
}

export async function send(user, { body, customerId }) {
  const fromAdmin = user.role === "ADMIN";
  const target = fromAdmin ? customerId : user.id;
  if (fromAdmin) {
    const found =
      target &&
      (await prisma.user.findFirst({ where: { id: target, role: "USER" } }));
    if (!found) throw new AppError(404, "Không tìm thấy khách hàng");
  }
  return prisma.chatMessage.create({
    data: { customerId: target, fromAdmin, body },
  });
}

// đánh dấu đã đọc tin của phía bên kia
export const markRead = (customerId, readerIsAdmin) =>
  prisma.chatMessage.updateMany({
    where: { customerId, fromAdmin: !readerIsAdmin, readAt: null },
    data: { readAt: new Date() },
  });

export const unreadForAdmin = async () => ({
  count: await prisma.chatMessage.count({
    where: { fromAdmin: false, readAt: null },
  }),
});

export async function conversations() {
  const latest = await prisma.chatMessage.groupBy({
    by: ["customerId"],
    _max: { id: true },
    orderBy: { _max: { id: "desc" } },
    take: 50,
  });
  const [messages, unread] = await Promise.all([
    prisma.chatMessage.findMany({
      where: { id: { in: latest.map((l) => l._max.id) } },
      include: {
        customer: {
          select: {
            id: true,
            fullName: true,
            email: true,
            phone: true,
            addresses: {
              orderBy: { isDefault: "desc" },
              take: 1,
              select: { phone: true },
            },
          },
        },
      },
      orderBy: { id: "desc" },
    }),
    prisma.chatMessage.groupBy({
      by: ["customerId"],
      where: { fromAdmin: false, readAt: null },
      _count: true,
    }),
  ]);
  const counts = new Map(unread.map((u) => [u.customerId, u._count]));
  return messages.map((m) => ({ ...m, unread: counts.get(m.customerId) ?? 0 }));
}
