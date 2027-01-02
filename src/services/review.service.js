import { prisma } from "../config/prisma.js";
import { AppError } from "../utils/AppError.js";
import { paginate } from "../utils/paginate.js";

export async function create(userId, { orderItemId, rating, comment }) {
  const item = await prisma.orderItem.findFirst({
    where: { id: orderItemId, order: { userId, status: "DELIVERED" } },
  });
  if (!item)
    throw new AppError(403, "Bạn chỉ đánh giá được sản phẩm đã mua và đã nhận");

  return prisma.$transaction(async (tx) => {
    const { productId } = item;
    // khóa dòng sản phẩm để điểm trung bình không bị tính sai khi nhiều người cùng gửi
    await tx.product.update({
      where: { id: productId },
      data: { updatedAt: new Date() },
    });
    const review = await tx.review.create({
      data: { userId, productId, orderItemId, rating, comment },
    });
    const stats = await tx.review.aggregate({
      where: { productId, isHidden: false },
      _avg: { rating: true },
      _count: true,
    });
    await tx.product.update({
      where: { id: productId },
      data: { ratingAvg: stats._avg.rating ?? 0, ratingCount: stats._count },
    });
    return review;
  });
}

export async function listByProduct(slug, { page, limit }) {
  const where = { isHidden: false, product: { slug } };
  const [items, total] = await Promise.all([
    prisma.review.findMany({
      where,
      include: { user: { select: { fullName: true, avatarUrl: true } } },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.review.count({ where }),
  ]);
  return paginate(items, total, { page, limit });
}

export async function reviewable(userId, slug) {
  const product = await prisma.product.findUnique({
    where: { slug },
    select: { id: true },
  });
  if (!product) throw new AppError(404, "Không tìm thấy sản phẩm");
  const item = await prisma.orderItem.findFirst({
    where: {
      productId: product.id,
      review: { is: null },
      order: { userId, status: "DELIVERED" },
    },
    select: { id: true },
  });
  return { orderItemId: item?.id ?? null };
}
