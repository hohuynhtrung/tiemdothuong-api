import { prisma } from "../config/prisma.js";
import { env } from "../config/env.js";
import { AppError } from "../utils/AppError.js";

export async function getPayment(userId, code) {
  const order = await prisma.order.findFirst({
    where: { code, userId, paymentMethod: "SEPAY" },
  });
  if (!order) throw new AppError(404, "Không tìm thấy đơn hàng");

  const payable =
    order.status === "PENDING" && order.paymentStatus === "UNPAID";
  const prefix = env.SEPAY_BANK?.toLowerCase() === "vietinbank" ? "SEVQR " : "";
  const description = `${prefix}${order.code}`;
  const params = new URLSearchParams({
    acc: env.SEPAY_ACCOUNT ?? "",
    bank: env.SEPAY_BANK ?? "",
    amount: String(order.total),
    des: description,
  });
  return {
    code: order.code,
    total: order.total,
    status: order.status,
    paymentStatus: order.paymentStatus,
    bank: env.SEPAY_BANK,
    account: env.SEPAY_ACCOUNT,
    description,
    qrUrl: payable ? `https://qr.sepay.vn/img?${params}` : null,
  };
}

export async function handleSepay(body) {
  if (body.transferType !== "in") return;
  const code = `${body.code ?? ""} ${body.content ?? ""}`
    .match(/DH\d{11}/i)?.[0]
    .toUpperCase();
  if (!code) return;
  const found = await prisma.order.findUnique({ where: { code } });
  if (!found || found.paymentMethod !== "SEPAY") return;

  try {
    await prisma.$transaction(async (tx) => {
      // update trước để khóa dòng, tránh đua với job tự hủy
      const order = await tx.order.update({
        where: { code },
        data: { updatedAt: new Date() },
      });
      await tx.paymentTransaction.create({
        data: {
          orderId: order.id,
          gatewayTxnId: String(body.id),
          amount: body.transferAmount,
          raw: body,
        },
      });
      const sum = await tx.paymentTransaction.aggregate({
        where: { orderId: order.id },
        _sum: { amount: true },
      });
      const paid = sum._sum.amount >= order.total;
      const cancelled = order.status === "CANCELLED";

      let adminNote;
      if (cancelled) adminNote = "Nhận tiền sau khi đơn đã hủy, cần hoàn tiền";
      else if (!paid)
        adminNote = `Khách chuyển thiếu, mới nhận ${sum._sum.amount}đ`;

      const confirm = paid && order.status === "PENDING";
      await tx.order.update({
        where: { id: order.id },
        data: {
          ...(paid && { paymentStatus: "PAID" }),
          ...(confirm && { status: "CONFIRMED" }),
          ...(adminNote && { adminNote }),
          ...(confirm && {
            history: {
              create: { status: "CONFIRMED", note: "Đã thanh toán SePay" },
            },
          }),
        },
      });
    });
  } catch (err) {
    if (err.code !== "P2002") throw err; // SePay gửi lại giao dịch đã xử lý
  }
}
