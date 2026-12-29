import { prisma } from "../config/prisma.js";
import { env } from "../config/env.js";
import { AppError } from "../utils/AppError.js";
import { getCart } from "./cart.service.js";
import { evaluate } from "./coupon.service.js";

const txOptions = { timeout: 15000 };

const shippingFeeOf = (method, subtotal) => {
  if (method === "EXPRESS") return 50000;
  return subtotal >= 500000 ? 0 : 30000;
};

export async function quote(
  userId,
  { shippingMethod, couponCode },
  db = prisma,
) {
  const { items, subtotal } = await getCart(userId, db);
  if (!items.length) throw new AppError(400, "Giỏ hàng trống");

  const applied = couponCode
    ? await evaluate(db, couponCode, userId, subtotal)
    : null;
  const discount = applied?.discount ?? 0;
  const shippingFee = shippingFeeOf(shippingMethod, subtotal);
  return {
    items,
    subtotal,
    discount,
    shippingFee,
    total: subtotal - discount + shippingFee,
    coupon: applied?.coupon ?? null,
  };
}

const newCode = () =>
  `DH${String(Date.now()).slice(-8)}${String(Math.floor(Math.random() * 1000)).padStart(3, "0")}`;

export function createOrder(userId, input) {
  const { addressId, paymentMethod, shippingMethod, note } = input;
  if (
    paymentMethod === "SEPAY" &&
    !(env.SEPAY_BANK && env.SEPAY_ACCOUNT && env.SEPAY_API_KEY)
  ) {
    throw new AppError(503, "Chưa cấu hình SePay");
  }

  return prisma.$transaction(async (tx) => {
    const address = await tx.address.findFirst({
      where: { id: addressId, userId },
    });
    if (!address) throw new AppError(404, "Không tìm thấy địa chỉ");

    const q = await quote(userId, input, tx);
    const bad = q.items.find((i) => !i.available);
    if (bad)
      throw new AppError(
        409,
        `"${bad.productName}" (${bad.size}, ${bad.color}) không đủ hàng`,
      );

    // xóa giỏ trước để chặn bấm đặt hàng hai lần
    const { count } = await tx.cartItem.deleteMany({
      where: { userId, id: { in: q.items.map((i) => i.id) } },
    });
    if (count !== q.items.length)
      throw new AppError(409, "Giỏ hàng vừa thay đổi, hãy thử lại");

    for (const item of q.items) {
      const stock = await tx.variant.updateMany({
        where: { id: item.variantId, stock: { gte: item.quantity } },
        data: { stock: { decrement: item.quantity } },
      });
      if (!stock.count)
        throw new AppError(409, `"${item.productName}" vừa hết hàng`);

      if (item.flashSaleItemId) {
        const sale = await tx.flashSaleItem.updateMany({
          where: {
            id: item.flashSaleItemId,
            sold: { lte: item.flashSaleQuantity - item.quantity },
          },
          data: { sold: { increment: item.quantity } },
        });
        if (!sale.count)
          throw new AppError(409, "Suất flash sale vừa hết, hãy thử lại");
      }
    }

    if (q.coupon) {
      const used = await tx.coupon.updateMany({
        where: { id: q.coupon.id, usedCount: { lt: q.coupon.usageLimit } },
        data: { usedCount: { increment: 1 } },
      });
      if (!used.count) throw new AppError(409, "Mã đã hết lượt dùng");
      // kiểm tra lại sau khi đã khóa dòng coupon
      const mine = await tx.couponUsage.count({
        where: { couponId: q.coupon.id, userId },
      });
      if (mine >= q.coupon.perUserLimit)
        throw new AppError(409, "Bạn đã dùng hết lượt của mã này");
    }

    const { id, userId: _, isDefault, ...shippingAddress } = address;
    const order = await tx.order.create({
      data: {
        code: newCode(),
        userId,
        paymentMethod,
        shippingMethod,
        shippingAddress,
        note,
        subtotal: q.subtotal,
        discount: q.discount,
        shippingFee: q.shippingFee,
        total: q.total,
        couponId: q.coupon?.id,
        items: {
          create: q.items.map((i) => ({
            productId: i.productId,
            variantId: i.variantId,
            flashSaleItemId: i.flashSaleItemId,
            productName: i.productName,
            sku: i.sku,
            size: i.size,
            color: i.color,
            imageUrl: i.imageUrl,
            price: i.price,
            quantity: i.quantity,
          })),
        },
        history: { create: { status: "PENDING", note: "Đặt hàng" } },
      },
    });
    if (q.coupon) {
      await tx.couponUsage.create({
        data: { couponId: q.coupon.id, userId, orderId: order.id },
      });
    }
    return order;
  }, txOptions);
}

// Hủy đơn và hoàn kho. `condition` quy định đơn nào được phép hủy
export function cancelOrder(orderId, condition, note) {
  return prisma.$transaction(async (tx) => {
    const { count } = await tx.order.updateMany({
      where: { id: orderId, ...condition },
      data: { status: "CANCELLED" },
    });
    if (!count) return false;

    const order = await tx.order.findUnique({
      where: { id: orderId },
      include: { items: true, couponUsage: true },
    });
    for (const item of order.items) {
      await tx.variant.updateMany({
        where: { id: item.variantId },
        data: { stock: { increment: item.quantity } },
      });
      if (item.flashSaleItemId) {
        await tx.flashSaleItem.updateMany({
          where: { id: item.flashSaleItemId },
          data: { sold: { decrement: item.quantity } },
        });
      }
    }
    if (order.couponUsage) {
      await tx.couponUsage.delete({ where: { id: order.couponUsage.id } });
      await tx.coupon.update({
        where: { id: order.couponId },
        data: { usedCount: { decrement: 1 } },
      });
    }
    await tx.orderStatusHistory.create({
      data: { orderId, status: "CANCELLED", note },
    });
    return true;
  }, txOptions);
}

export async function cancelExpiredOrders() {
  const condition = {
    status: "PENDING",
    paymentMethod: "SEPAY",
    paymentStatus: "UNPAID",
    payments: { none: {} },
  };
  const orders = await prisma.order.findMany({
    where: {
      ...condition,
      createdAt: { lt: new Date(Date.now() - 30 * 60_000) },
    },
    select: { id: true },
  });
  for (const { id } of orders)
    await cancelOrder(id, condition, "Quá hạn thanh toán");
}
