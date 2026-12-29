import { prisma } from "../config/prisma.js";
import { AppError } from "../utils/AppError.js";

const cartInclude = () => {
  const now = new Date();
  return {
    variant: {
      include: {
        product: {
          include: {
            images: { orderBy: { position: "asc" }, take: 1 },
            flashSales: {
              where: {
                flashSale: { startsAt: { lte: now }, endsAt: { gt: now } },
              },
            },
          },
        },
      },
    },
  };
};

function toLine({ id, variant, quantity }) {
  const { product } = variant;
  const sale = product.flashSales
    .filter(
      (s) => s.quantity - s.sold >= quantity && s.salePrice < variant.price,
    )
    .sort((a, b) => a.salePrice - b.salePrice)[0];
  const price = sale?.salePrice ?? variant.price;

  return {
    id,
    variantId: variant.id,
    productId: product.id,
    productName: product.name,
    slug: product.slug,
    sku: variant.sku,
    size: variant.size,
    color: variant.color,
    imageUrl: product.images[0]?.url ?? null,
    price,
    originalPrice: variant.price,
    quantity,
    stock: variant.stock,
    lineTotal: price * quantity,
    available:
      product.isActive && variant.isActive && variant.stock >= quantity,
    flashSaleItemId: sale?.id ?? null,
    flashSaleQuantity: sale?.quantity ?? null,
  };
}

export async function getCart(userId, db = prisma) {
  const rows = await db.cartItem.findMany({
    where: { userId },
    include: cartInclude(),
    orderBy: { id: "desc" },
  });
  const items = rows.map(toLine);
  return { items, subtotal: items.reduce((sum, i) => sum + i.lineTotal, 0) };
}

async function checkStock(variantId, quantity) {
  const variant = await prisma.variant.findFirst({
    where: { id: variantId, isActive: true, product: { isActive: true } },
  });
  if (!variant) throw new AppError(404, "Sản phẩm không còn bán");
  if (quantity > variant.stock)
    throw new AppError(409, `Chỉ còn ${variant.stock} sản phẩm`);
}

export async function addItem(userId, { variantId, quantity }) {
  const key = { userId_variantId: { userId, variantId } };
  const current = await prisma.cartItem.findUnique({ where: key });
  const total = (current?.quantity ?? 0) + quantity;
  await checkStock(variantId, total);
  await prisma.cartItem.upsert({
    where: key,
    update: { quantity: total },
    create: { userId, variantId, quantity },
  });
  return getCart(userId);
}

export async function updateItem(userId, id, quantity) {
  const item = await prisma.cartItem.findFirst({ where: { id, userId } });
  if (!item) throw new AppError(404, "Không tìm thấy sản phẩm trong giỏ");
  await checkStock(item.variantId, quantity);
  await prisma.cartItem.update({ where: { id }, data: { quantity } });
  return getCart(userId);
}

export async function removeItem(userId, id) {
  await prisma.cartItem.deleteMany({ where: { id, userId } });
  return getCart(userId);
}
