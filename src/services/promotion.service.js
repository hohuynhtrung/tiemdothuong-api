import { prisma } from "../config/prisma.js";
import { pushToUsers } from "../socket.js";
import { AppError } from "../utils/AppError.js";
import { paginate } from "../utils/paginate.js";
import { WELCOME_MS, sendWelcome } from "./welcome.service.js";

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

async function notifyCoupon(coupon, users) {
  const value =
    coupon.type === "PERCENT"
      ? `${coupon.value}%`
      : `${coupon.value.toLocaleString("vi-VN")} VNĐ`;
  const expires = coupon.expiresAt.toLocaleDateString("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
  });
  const body = `Mã ${coupon.code} giảm ${value}, hạn đến ${expires}`;
  await prisma.notification.createMany({
    data: users.map((u) => ({
      userId: u.id,
      title: "Bạn có mã giảm giá mới",
      body,
      link: "/products",
    })),
  });
  pushToUsers(
    users.map((u) => u.id),
    body,
  );
}

async function saveCoupon(id, { userIds, ...data }) {
  if (data.newUserOnly) {
    data.isPrivate = false;
    data.perUserLimit = 1;
  }
  const selected = data.isPrivate
    ? await prisma.user.findMany({
        where: { id: { in: userIds }, role: "USER" },
        select: { id: true },
      })
    : [];
  if (data.isPrivate && !selected.length)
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
        data: { ...data, allowedUsers: { set: selected } },
      })
    : await prisma.coupon.create({
        data: { ...data, allowedUsers: { connect: selected } },
      });

  if (coupon.isActive && coupon.newUserOnly) {
    // báo cho tài khoản vừa tạo trong 24 giờ qua
    if (!old && coupon.startsAt <= new Date()) {
      const recent = await prisma.user.findMany({
        where: {
          role: "USER",
          createdAt: { gt: new Date(Date.now() - WELCOME_MS) },
        },
        select: { id: true, createdAt: true },
      });
      await sendWelcome(coupon, recent);
    }
  } else if (coupon.isActive) {
    let targets = [];
    if (coupon.isPrivate) {
      const known = new Set(old?.allowedUsers.map((u) => u.id));
      targets = selected.filter((u) => !known.has(u.id));
    } else if (!old) {
      targets = await prisma.user.findMany({
        where: { role: "USER", emailVerifiedAt: { not: null } },
        select: { id: true },
      });
    }
    if (targets.length) await notifyCoupon(coupon, targets);
  }
  return coupon;
}

export const createCoupon = (data) => saveCoupon(null, data);
export const updateCoupon = (id, data) => saveCoupon(id, data);

export async function deleteCoupon(id) {
  const used = await prisma.order.count({ where: { couponId: id } });
  if (used)
    await prisma.coupon.update({ where: { id }, data: { isActive: false } });
  else await prisma.coupon.delete({ where: { id } });
}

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

export const listFlashSales = () =>
  prisma.flashSale.findMany({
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
        `Giá sale của "${product.name}" phải thấp hơn ${product.minPrice} VNĐ`,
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
