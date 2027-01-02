import { prisma } from "../config/prisma.js";
import { pushToUsers } from "../socket.js";

export const WELCOME_MS = 24 * 3600_000;

export async function sendWelcome(coupon, users) {
  if (!users.length) return;
  const value =
    coupon.type === "PERCENT"
      ? `${coupon.value}%`
      : `${coupon.value.toLocaleString("vi-VN")} VNĐ`;
  const rows = users.map((u) => {
    const deadline = new Date(
      Math.min(u.createdAt.getTime() + WELCOME_MS, coupon.expiresAt.getTime()),
    );
    const time = deadline.toLocaleString("vi-VN", {
      timeZone: "Asia/Ho_Chi_Minh",
    });
    return {
      userId: u.id,
      title: "Quà cho thành viên mới",
      body: `Nhập mã ${coupon.code} giảm ${value}, dùng 1 lần, hạn đến ${time}`,
      link: "/products",
    };
  });
  await prisma.notification.createMany({ data: rows });
  pushToUsers(
    users.map((u) => u.id),
    `Bạn có mã giảm ${value} cho thành viên mới`,
  );
}

export async function welcomeNewUser(user) {
  try {
    const now = new Date();
    const coupons = await prisma.coupon.findMany({
      where: {
        newUserOnly: true,
        isActive: true,
        startsAt: { lte: now },
        expiresAt: { gt: now },
      },
    });
    for (const coupon of coupons) {
      if (coupon.usedCount < coupon.usageLimit)
        await sendWelcome(coupon, [user]);
    }
  } catch (err) {
    console.error("Gửi mã chào mừng lỗi:", err.message); // không làm hỏng đăng ký
  }
}
