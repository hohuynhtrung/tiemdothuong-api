import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function upsertUser(email, password, fullName, role) {
  return prisma.user.upsert({
    where: { email },
    update: {},
    create: {
      email,
      fullName,
      role,
      passwordHash: await bcrypt.hash(password, 12),
      emailVerifiedAt: new Date(),
    },
  });
}

async function main() {
  await upsertUser(
    "admin@tiemdothuong.vn",
    "Admin@123456",
    "Quản trị viên",
    "ADMIN",
  );
  await upsertUser(
    "user@tiemdothuong.vn",
    "User@123456",
    "Khách dùng thử",
    "USER",
  );

  const brand = await prisma.brand.upsert({
    where: { slug: "thuong" },
    update: {},
    create: { name: "Thường", slug: "thuong" },
  });

  const products = [
    {
      category: ["Áo", "ao"],
      name: "Áo thun cotton trơn",
      slug: "ao-thun-cotton-tron",
      code: "AT",
      price: 129000,
    },
    {
      category: ["Quần", "quan"],
      name: "Quần kaki ống đứng",
      slug: "quan-kaki-ong-dung",
      code: "QK",
      price: 289000,
    },
  ];
  const colors = [
    ["Trắng", "TR"],
    ["Đen", "DE"],
  ];
  const sizes = ["S", "M", "L", "XL"];

  for (const p of products) {
    const [name, slug] = p.category;
    const category = await prisma.category.upsert({
      where: { slug },
      update: {},
      create: { name, slug },
    });

    await prisma.product.upsert({
      where: { slug: p.slug },
      update: {},
      create: {
        name: p.name,
        slug: p.slug,
        description: `${p.name}, form cơ bản, dễ phối, mặc hằng ngày.`,
        categoryId: category.id,
        brandId: brand.id,
        minPrice: p.price,
        isFeatured: true,
        variants: {
          create: colors.flatMap(([color, c]) =>
            sizes.map((size) => ({
              sku: `${p.code}-${c}-${size}`,
              color,
              size,
              price: p.price,
              stock: 20,
            })),
          ),
        },
      },
    });
  }

  const sale = {
    startsAt: new Date(),
    endsAt: new Date(Date.now() + 7 * 86400_000),
  };
  const existing = await prisma.flashSale.findFirst({
    where: { name: "Flash sale tuần này" },
  });
  if (existing) {
    await prisma.flashSale.update({ where: { id: existing.id }, data: sale });
  } else {
    const product = await prisma.product.findUnique({
      where: { slug: "ao-thun-cotton-tron" },
    });
    await prisma.flashSale.create({
      data: {
        ...sale,
        name: "Flash sale tuần này",
        items: {
          create: { productId: product.id, salePrice: 99000, quantity: 50 },
        },
      },
    });
  }

  const period = {
    startsAt: new Date(),
    expiresAt: new Date(Date.now() + 30 * 86400_000),
  };
  for (const coupon of [
    {
      code: "GIAM10",
      type: "PERCENT",
      value: 10,
      maxDiscount: 50000,
      minOrder: 200000,
      usageLimit: 100,
    },
    {
      code: "GIAM30K",
      type: "FIXED",
      value: 30000,
      minOrder: 150000,
      usageLimit: 100,
    },
  ]) {
    await prisma.coupon.upsert({
      where: { code: coupon.code },
      update: period,
      create: { ...coupon, ...period },
    });
  }

  const extra = [
    [
      "ao",
      "Áo",
      "Áo polo pique",
      "ao-polo-pique",
      "AP",
      219000,
      "Vải pique thoáng, cổ dệt, hợp đi làm và đi chơi.",
    ],
    [
      "ao",
      "Áo",
      "Áo sơ mi oxford",
      "ao-so-mi-oxford",
      "SM",
      329000,
      "Vải oxford đứng form, hợp công sở.",
    ],
    [
      "ao",
      "Áo",
      "Áo hoodie nỉ",
      "ao-hoodie-ni",
      "HD",
      359000,
      "Nỉ ấm, có mũ, hợp trời se lạnh.",
    ],
    [
      "quan",
      "Quần",
      "Quần jean slim",
      "quan-jean-slim",
      "QJ",
      399000,
      "Jean co giãn nhẹ, dáng ôm vừa.",
    ],
    [
      "quan",
      "Quần",
      "Quần short thể thao",
      "quan-short-the-thao",
      "QS",
      149000,
      "Nhẹ, nhanh khô, hợp tập luyện và mặc nhà.",
    ],
  ];
  for (const [
    catSlug,
    catName,
    name,
    slug,
    code,
    price,
    description,
  ] of extra) {
    const category = await prisma.category.upsert({
      where: { slug: catSlug },
      update: {},
      create: { slug: catSlug, name: catName },
    });
    await prisma.product.upsert({
      where: { slug },
      update: {},
      create: {
        name,
        slug,
        description,
        categoryId: category.id,
        brandId: brand.id,
        minPrice: price,
        variants: {
          create: colors.flatMap(([color, c]) =>
            sizes.map((size) => ({
              sku: `${code}-${c}-${size}`,
              color,
              size,
              price,
              stock: 20,
            })),
          ),
        },
      },
    });
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
