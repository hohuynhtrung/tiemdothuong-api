import { prisma } from "../config/prisma.js";
import { Product, ProductImage, Category, FlashSale } from "../models/index.js";
import { AppError } from "../utils/AppError.js";
import { slugify } from "../utils/slug.js";
import { uploadBuffer, destroyImage } from "./media.service.js";

const activeSale = () => {
  const now = new Date();
  return { startsAt: { lte: now }, endsAt: { gt: now } };
};

const cardInclude = () => ({
  brand: { select: { name: true, slug: true } },
  images: { orderBy: { position: "asc" }, take: 1 },
  variants: {
    where: { isActive: true, stock: { gt: 0 } },
    select: { id: true },
    take: 1,
  },
  flashSales: { where: { flashSale: activeSale() } },
});

const salePriceOf = (items) => {
  const prices = items
    .filter((i) => i.sold < i.quantity)
    .map((i) => i.salePrice);
  return prices.length ? Math.min(...prices) : null;
};

const toCard = (p) => ({
  id: p.id,
  name: p.name,
  slug: p.slug,
  price: p.minPrice,
  salePrice: salePriceOf(p.flashSales),
  ratingAvg: p.ratingAvg,
  ratingCount: p.ratingCount,
  soldCount: p.soldCount,
  brand: p.brand,
  image: p.images[0]?.url ?? null,
  inStock: p.variants.length > 0,
});

const sortMap = {
  newest: { createdAt: "desc" },
  price_asc: { minPrice: "asc" },
  price_desc: { minPrice: "desc" },
  best_selling: { soldCount: "desc" },
  rating: { ratingAvg: "desc" },
};

const paginate = (items, total, page, limit) => ({
  items,
  pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
});

export async function list({
  page,
  limit,
  q,
  category,
  brand,
  minPrice,
  maxPrice,
  rating,
  sort,
}) {
  const and = [{ isActive: true }];
  if (q) {
    and.push({
      OR: [
        { name: { contains: q, mode: "insensitive" } },
        { brand: { name: { contains: q, mode: "insensitive" } } },
      ],
    });
  }
  if (category)
    and.push({
      category: { OR: [{ slug: category }, { parent: { slug: category } }] },
    });
  if (brand) and.push({ brand: { slug: { in: brand.split(",") } } });
  if (minPrice !== undefined) and.push({ minPrice: { gte: minPrice } });
  if (maxPrice !== undefined) and.push({ minPrice: { lte: maxPrice } });
  if (rating) and.push({ ratingAvg: { gte: rating } });

  const where = { AND: and };
  const [items, total] = await Promise.all([
    Product.findMany({
      where,
      include: cardInclude(),
      orderBy: [sortMap[sort], { id: "desc" }],
      skip: (page - 1) * limit,
      take: limit,
    }),
    Product.count({ where }),
  ]);
  return paginate(items.map(toCard), total, page, limit);
}

export async function detail(slug) {
  const product = await Product.findFirst({
    where: { slug, isActive: true },
    include: {
      brand: true,
      category: true,
      images: { orderBy: { position: "asc" } },
      variants: { where: { isActive: true }, orderBy: { id: "asc" } },
      flashSales: {
        where: { flashSale: activeSale() },
        include: { flashSale: true },
      },
    },
  });
  if (!product) throw new AppError(404, "Không tìm thấy sản phẩm");
  const { flashSales, ...rest } = product;
  return {
    ...rest,
    salePrice: salePriceOf(flashSales),
    saleEndsAt: salePriceOf(flashSales) ? flashSales[0].flashSale.endsAt : null,
  };
}

export async function home() {
  const find = (where, orderBy) =>
    Product.findMany({
      where: { isActive: true, ...where },
      orderBy,
      take: 8,
      include: cardInclude(),
    });

  const [categories, featured, bestSellers, sale] = await Promise.all([
    Category.findMany({ where: { parentId: null }, orderBy: { name: "asc" } }),
    find({ isFeatured: true }, { createdAt: "desc" }),
    find({}, { soldCount: "desc" }),
    FlashSale.findFirst({
      where: activeSale(),
      orderBy: { endsAt: "asc" },
      include: { items: { include: { product: { include: cardInclude() } } } },
    }),
  ]);

  return {
    categories,
    featured: featured.map(toCard),
    bestSellers: bestSellers.map(toCard),
    flashSale: sale && {
      name: sale.name,
      endsAt: sale.endsAt,
      items: sale.items
        .filter((i) => i.product.isActive && i.sold < i.quantity)
        .map((i) => ({
          ...toCard(i.product),
          quantity: i.quantity,
          sold: i.sold,
        })),
    },
  };
}

// ----- Admin -----
export async function adminList({ page, limit, q, category, brand }) {
  const where = {
    ...(q && { name: { contains: q, mode: "insensitive" } }),
    ...(category && {
      category: { OR: [{ slug: category }, { parent: { slug: category } }] },
    }),
    ...(brand && { brand: { slug: brand } }),
  };
  const [items, total] = await Promise.all([
    prisma.product.findMany({
      where,
      include: {
        brand: true,
        category: true,
        images: true,
        variants: true,
        flashSales: { where: { flashSale: activeSale() } },
      },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.product.count({ where }),
  ]);
  return paginate(
    items.map(({ flashSales, ...p }) => ({
      ...p,
      salePrice: salePriceOf(flashSales),
    })),
    total,
    page,
    limit,
  );
}

export const adminDetail = (id) =>
  Product.findUniqueOrThrow({
    where: { id },
    include: {
      images: { orderBy: { position: "asc" } },
      variants: { where: { isActive: true } },
    },
  });

const minPriceOf = (variants) => Math.min(...variants.map((v) => v.price));

export async function create({ variants, ...data }) {
  let slug = slugify(data.name);
  if (await Product.findUnique({ where: { slug } }))
    slug = `${slug}-${Date.now().toString(36)}`;
  return Product.create({
    data: {
      ...data,
      slug,
      minPrice: minPriceOf(variants),
      variants: { create: variants },
    },
    include: { variants: true },
  });
}

export function update(id, { variants, ...data }) {
  return prisma.$transaction(async (tx) => {
    await tx.product.update({
      where: { id },
      data: { ...data, minPrice: minPriceOf(variants) },
    });

    const keptIds = [];
    for (const v of variants) {
      const saved = await tx.variant.upsert({
        where: {
          productId_size_color: { productId: id, size: v.size, color: v.color },
        },
        update: { ...v, isActive: true },
        create: { ...v, productId: id },
      });
      keptIds.push(saved.id);
    }
    // ẩn thay vì xóa variant không còn trong danh sách
    await tx.variant.updateMany({
      where: { productId: id, id: { notIn: keptIds } },
      data: { isActive: false },
    });

    return tx.product.findUnique({
      where: { id },
      include: { variants: true },
    });
  });
}

// xóa mềm để không ảnh hưởng đơn hàng và đánh giá cũ
export const remove = (id) =>
  Product.update({ where: { id }, data: { isActive: false } });

export async function addImages(productId, files = []) {
  if (!files.length) throw new AppError(422, "Chưa chọn ảnh");
  await Product.findUniqueOrThrow({ where: { id: productId } });
  const last = await ProductImage.aggregate({
    where: { productId },
    _max: { position: true },
  });
  const start = (last._max.position ?? -1) + 1;
  const uploaded = await Promise.all(
    files.map((f) => uploadBuffer(f.buffer, "products")),
  );
  await ProductImage.createMany({
    data: uploaded.map((u, i) => ({ ...u, productId, position: start + i })),
  });
  return ProductImage.findMany({
    where: { productId },
    orderBy: { position: "asc" },
  });
}

export async function removeImage(productId, imageId) {
  const image = await ProductImage.findFirst({
    where: { id: imageId, productId },
  });
  if (!image) throw new AppError(404, "Không tìm thấy ảnh");
  await ProductImage.delete({ where: { id: imageId } });
  if (image.publicId) await destroyImage(image.publicId);
}

export async function recommend(userId, source) {
  const [cart, wishlist] = await Promise.all([
    prisma.cartItem.findMany({
      where: { userId },
      select: { variant: { select: { productId: true } } },
    }),
    prisma.wishlistItem.findMany({
      where: { userId },
      select: { productId: true },
    }),
  ]);
  const cartIds = cart.map((i) => i.variant.productId);
  const likedIds = wishlist.map((i) => i.productId);
  const seeds = source === "cart" ? cartIds : likedIds;
  const exclude = new Set([...cartIds, ...likedIds]);
  const result = [];

  async function fill(where, orderBy = { soldCount: "desc" }) {
    if (result.length >= 8) return;
    const found = await Product.findMany({
      where: {
        AND: [
          {
            isActive: true,
            variants: { some: { isActive: true, stock: { gt: 0 } } },
          },
          { id: { notIn: [...exclude] } },
          where,
        ],
      },
      include: cardInclude(),
      orderBy,
      take: 8 - result.length,
    });
    for (const p of found) {
      exclude.add(p.id);
      result.push(p);
    }
  }

  if (seeds.length) {
    // collaborative filtering đơn giản: sản phẩm hay được mua cùng
    const together = await prisma.orderItem.groupBy({
      by: ["productId"],
      where: {
        productId: { notIn: [...exclude] },
        order: {
          status: { not: "CANCELLED" },
          items: { some: { productId: { in: seeds } } },
        },
      },
      _sum: { quantity: true },
      orderBy: { _sum: { quantity: "desc" } },
      take: 8,
    });
    await fill({ id: { in: together.map((t) => t.productId) } });

    const seedProducts = await Product.findMany({
      where: { id: { in: seeds } },
      select: { categoryId: true },
    });
    const categoryIds = [...new Set(seedProducts.map((p) => p.categoryId))];
    await fill({
      categoryId:
        source === "cart" ? { notIn: categoryIds } : { in: categoryIds },
    });
  }

  await fill({});
  return result.map(toCard);
}

export const restore = (id) =>
  Product.update({ where: { id }, data: { isActive: true } });
