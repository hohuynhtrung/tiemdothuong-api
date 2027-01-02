import { prisma } from "../config/prisma.js";
import { AppError } from "../utils/AppError.js";
import { paginate } from "../utils/paginate.js";

const person = {
  select: { id: true, fullName: true, email: true, phone: true },
};

export async function listCoupons({ page, limit, q }) {
  const where = q ? { code: { contains: q, mode: "insensitive" } } : {};
  const [items, total] = await Promise.all([
    prisma.coupon.findMany({
      where,
      include: { allowedUsers: person },
      orderBy: { id: "desc" },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.coupon.count({ where }),
  ]);
  return paginate(items, total, { page, limit });
}

async function saveCoupon(id, { userIds, ...data }) {
  const users = data.isPrivate
    ? await prisma.user.findMany({
        where: { id: { in: userIds }, role: "USER" },
        select: { id: true },
      })
    : [];
  if (data.isPrivate && !users.length)
    throw new AppError(422, "Chọn ít nhất một khách hàng");

  const old = id
    ? await prisma.coupon.findUniqueOrThrow({
        where: { id },
        include: { allowedUsers: { select: { id: true } } },
      })
    : null;
  const coupon = id
    ? await prisma.coupon.update({
        where: { id },
        data: { ...data, allowedUsers: { set: users } },
      })
    : await prisma.coupon.create({
        data: { ...data, allowedUsers: { connect: users } },
      });

  // báo cho những khách vừa được cấp mã
  const known = new Set(old?.allowedUsers.map((u) => u.id));
  const added = users.filter((u) => !known.has(u.id));
  if (data.isActive && added.length) {
    await prisma.notification.createMany({
      data: added.map((u) => ({
        userId: u.id,
        title: "Bạn được tặng mã giảm giá",
        body: `Nhập mã ${coupon.code} khi thanh toán`,
        link: "/products",
      })),
    });
  }
  return coupon;
}

export const createCoupon = (data) => saveCoupon(null, data);
export const updateCoupon = (id, data) => saveCoupon(id, data);

export async function couponDetail(id) {
  const { allowedUsers, usages, ...coupon } =
    await prisma.coupon.findUniqueOrThrow({
      where: { id },
      include: {
        allowedUsers: person,
        usages: {
          include: { user: person, order: { select: { code: true } } },
        },
      },
    });
  const rows = new Map(allowedUsers.map((u) => [u.id, { ...u, orders: [] }]));
  for (const { user, order } of usages) {
    if (!rows.has(user.id)) rows.set(user.id, { ...user, orders: [] });
    rows.get(user.id).orders.push(order.code);
  }
  return { ...coupon, customers: [...rows.values()] };
}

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
        include: {
          include: {
            items: {
              include: {
                product: {
                  select: {
                    name: true,
                    minPrice: true,
                    images: { orderBy: { position: "asc" }, take: 1 },
                  },
                },
              },
            },
          },
        },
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
