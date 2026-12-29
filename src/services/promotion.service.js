import { prisma } from "../config/prisma.js";
import { AppError } from "../utils/AppError.js";
import { paginate } from "../utils/paginate.js";

export async function listCoupons({ page, limit, q }) {
  const where = q ? { code: { contains: q, mode: "insensitive" } } : {};
  const [items, total] = await Promise.all([
    prisma.coupon.findMany({
      where,
      orderBy: { id: "desc" },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.coupon.count({ where }),
  ]);
  return paginate(items, total, { page, limit });
}

export const createCoupon = (data) => prisma.coupon.create({ data });
export const updateCoupon = (id, data) =>
  prisma.coupon.update({ where: { id }, data });

// mã đã gắn với đơn hàng thì chỉ tắt, không xóa
export async function deleteCoupon(id) {
  const used = await prisma.order.count({ where: { couponId: id } });
  if (used)
    await prisma.coupon.update({ where: { id }, data: { isActive: false } });
  else await prisma.coupon.delete({ where: { id } });
}

export const listFlashSales = () =>
  prisma.flashSale.findMany({
    include: {
      items: {
        include: { product: { select: { name: true, minPrice: true } } },
      },
    },
    orderBy: { startsAt: "desc" },
  });

async function checkPrices(tx, items) {
  for (const item of items) {
    const product = await tx.product.findFirst({
      where: { id: item.productId, isActive: true },
    });
    if (!product)
      throw new AppError(422, `Sản phẩm ${item.productId} không tồn tại`);
    if (item.salePrice >= product.minPrice) {
      throw new AppError(
        422,
        `Giá sale của "${product.name}" phải thấp hơn ${product.minPrice}đ`,
      );
    }
  }
}

export function createFlashSale({ items, ...data }) {
  return prisma.$transaction(async (tx) => {
    await checkPrices(tx, items);
    return tx.flashSale.create({
      data: { ...data, items: { create: items } },
      include: { items: true },
    });
  });
}

export function updateFlashSale(id, { items, ...data }) {
  return prisma.$transaction(
    async (tx) => {
      await checkPrices(tx, items);
      await tx.flashSale.update({ where: { id }, data });
      await tx.flashSaleItem.deleteMany({
        where: {
          flashSaleId: id,
          productId: { notIn: items.map((i) => i.productId) },
        },
      });
      for (const item of items) {
        const saved = await tx.flashSaleItem.upsert({
          where: {
            flashSaleId_productId: {
              flashSaleId: id,
              productId: item.productId,
            },
          },
          update: item,
          create: { ...item, flashSaleId: id },
        });
        if (saved.quantity < saved.sold)
          throw new AppError(422, "Số suất không được nhỏ hơn số đã bán");
      }
      return tx.flashSale.findUnique({
        where: { id },
        include: { items: true },
      });
    },
    { timeout: 15000 },
  );
}

export const deleteFlashSale = (id) =>
  prisma.flashSale.delete({ where: { id } });
