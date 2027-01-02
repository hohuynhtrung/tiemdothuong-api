import { AppError } from "../utils/AppError.js";
import { WELCOME_MS } from "./welcome.service.js";

export async function evaluate(db, code, userId, subtotal) {
  const coupon = await db.coupon.findUnique({ where: { code } });
  const now = new Date();
  if (
    !coupon ||
    !coupon.isActive ||
    coupon.startsAt > now ||
    coupon.expiresAt <= now
  ) {
    throw new AppError(400, "Mã giảm giá không hợp lệ hoặc đã hết hạn");
  }
  if (coupon.usedCount >= coupon.usageLimit)
    throw new AppError(400, "Mã đã hết lượt dùng");
  if (subtotal < coupon.minOrder) {
    throw new AppError(
      400,
      `Đơn tối thiểu ${coupon.minOrder.toLocaleString("vi-VN")}đ`,
    );
  }
  const used = await db.couponUsage.count({
    where: { couponId: coupon.id, userId },
  });
  if (used >= coupon.perUserLimit)
    throw new AppError(400, "Bạn đã dùng hết lượt của mã này");

  let discount =
    coupon.type === "PERCENT"
      ? Math.floor((subtotal * coupon.value) / 100)
      : coupon.value;
  if (coupon.maxDiscount) discount = Math.min(discount, coupon.maxDiscount);
  if (coupon.isPrivate) {
    const allowed = await db.coupon.count({
      where: { id: coupon.id, allowedUsers: { some: { id: userId } } },
    });
    if (!allowed)
      throw new AppError(400, "Mã này không áp dụng cho tài khoản của bạn");
  }
  if (coupon.newUserOnly) {
    const user = await db.user.findUniqueOrThrow({
      where: { id: userId },
      select: { createdAt: true },
    });
    if (Date.now() - user.createdAt.getTime() > WELCOME_MS) {
      throw new AppError(
        400,
        "Mã chỉ dùng trong 24 giờ đầu sau khi tạo tài khoản",
      );
    }
  }
  return { coupon, discount: Math.min(discount, subtotal) };
}
