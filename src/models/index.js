import { prisma } from "../config/prisma.js";

export const User = prisma.user;
export const AuthToken = prisma.authToken;
export const RefreshToken = prisma.refreshToken;
export const Address = prisma.address;
export const Category = prisma.category;
export const Brand = prisma.brand;
export const Product = prisma.product;
export const ProductImage = prisma.productImage;
export const FlashSale = prisma.flashSale;
