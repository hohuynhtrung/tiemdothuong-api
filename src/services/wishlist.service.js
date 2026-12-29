import { prisma } from "../config/prisma.js";
import { env } from "../config/env.js";
import { AppError } from "../utils/AppError.js";
import { enqueueMail } from "../queues/mail.queue.js";

const productInclude = () => {
  const now = new Date();
  return {
    images: { orderBy: { position: "asc" }, take: 1 },
    flashSales: {
      where: { flashSale: { startsAt: { lte: now }, endsAt: { gt: now } } },
    },
  };
};

const currentPrice = (p) =>
  Math.min(
    p.minPrice,
    ...p.flashSales.filter((s) => s.sold < s.quantity).map((s) => s.salePrice),
  );

const escapeHtml = (s) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export async function list(userId) {
  const rows = await prisma.wishlistItem.findMany({
    where: { userId, product: { isActive: true } },
    include: { product: { include: productInclude() } },
    orderBy: { createdAt: "desc" },
  });
  return rows.map(({ product }) => ({
    productId: product.id,
    name: product.name,
    slug: product.slug,
    image: product.images[0]?.url ?? null,
    price: currentPrice(product),
  }));
}

export async function add(userId, productId) {
  const product = await prisma.product.findFirst({
    where: { id: productId, isActive: true },
    include: productInclude(),
  });
  if (!product) throw new AppError(404, "Không tìm thấy sản phẩm");
  await prisma.wishlistItem.upsert({
    where: { userId_productId: { userId, productId } },
    update: {},
    create: { userId, productId, priceAtAdd: currentPrice(product) },
  });
}

export const remove = (userId, productId) =>
  prisma.wishlistItem.deleteMany({ where: { userId, productId } });

// priceAtAdd lưu giá gần nhất đã ghi nhận, để mỗi lần giảm chỉ báo một lần
export async function checkPriceDrops() {
  let lastId = 0;
  while (true) {
    const rows = await prisma.wishlistItem.findMany({
      where: { id: { gt: lastId }, product: { isActive: true } },
      include: { user: true, product: { include: productInclude() } },
      orderBy: { id: "asc" },
      take: 100,
    });
    if (!rows.length) return;
    lastId = rows.at(-1).id;

    for (const { id, userId, user, product, priceAtAdd } of rows) {
      const price = currentPrice(product);
      if (price === priceAtAdd) continue;

      const text = `${product.name} giảm còn ${price.toLocaleString("vi-VN")}đ`;
      const notify = await prisma.$transaction(async (tx) => {
        const { count } = await tx.wishlistItem.updateMany({
          where: { id, priceAtAdd },
          data: { priceAtAdd: price },
        });
        if (!count || price > priceAtAdd) return false;
        await tx.notification.create({
          data: {
            userId,
            title: "Sản phẩm yêu thích giảm giá",
            body: text,
            link: `/products/${product.slug}`,
          },
        });
        return true;
      });

      if (notify) {
        await enqueueMail({
          to: user.email,
          subject: "Sản phẩm yêu thích giảm giá",
          html: `<p>${escapeHtml(text)}</p><a href="${env.CLIENT_URL}/products/${product.slug}">Xem ngay</a>`,
        });
      }
    }
  }
}
