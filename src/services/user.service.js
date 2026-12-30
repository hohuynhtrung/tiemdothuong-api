import { v2 as cloudinary } from "cloudinary";
import { prisma } from "../config/prisma.js";
import { env } from "../config/env.js";
import { User } from "../models/index.js";
import { AppError } from "../utils/AppError.js";
import { publicUser } from "./auth.service.js";

export async function getCounts(userId) {
  const [cart, wishlist, unread] = await Promise.all([
    prisma.cartItem.aggregate({ where: { userId }, _sum: { quantity: true } }),
    prisma.wishlistItem.count({
      where: { userId, product: { isActive: true } },
    }),
    prisma.notification.count({ where: { userId, readAt: null } }),
  ]);
  return { cart: cart._sum.quantity ?? 0, wishlist, unread };
}

export const getProfile = async (id) =>
  publicUser(await User.findUniqueOrThrow({ where: { id } }));

export const updateProfile = async (id, data) =>
  publicUser(await User.update({ where: { id }, data }));

export async function updateAvatar(id, file) {
  if (!env.CLOUDINARY_URL) throw new AppError(503, "Chưa cấu hình Cloudinary");
  if (!file) throw new AppError(422, "Chưa chọn ảnh");
  const result = await new Promise((resolve, reject) => {
    cloudinary.uploader
      .upload_stream(
        {
          folder: "tiemdothuong/avatars",
          public_id: `user-${id}`,
          overwrite: true,
          transformation: { width: 300, height: 300, crop: "fill" },
        },
        (err, res) => (err ? reject(err) : resolve(res)),
      )
      .end(file.buffer);
  });
  return updateProfile(id, { avatarUrl: result.secure_url });
}
