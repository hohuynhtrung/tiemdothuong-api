import { AppError } from "../utils/AppError.js";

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
  return { coupon, discount: Math.min(discount, subtotal) };
}
