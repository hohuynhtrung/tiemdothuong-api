import { prisma } from "../config/prisma.js";
import { Address } from "../models/index.js";
import { AppError } from "../utils/AppError.js";

export const list = (userId) =>
  Address.findMany({
    where: { userId },
    orderBy: [{ isDefault: "desc" }, { id: "desc" }],
  });

export function create(userId, data) {
  return prisma.$transaction(async (tx) => {
    const isDefault =
      data.isDefault || (await tx.address.count({ where: { userId } })) === 0;
    if (isDefault)
      await tx.address.updateMany({
        where: { userId },
        data: { isDefault: false },
      });
    return tx.address.create({ data: { ...data, isDefault, userId } });
  });
}

export function update(userId, id, data) {
  return prisma.$transaction(async (tx) => {
    const current = await tx.address.findFirst({ where: { id, userId } });
    if (!current) throw new AppError(404, "Không tìm thấy địa chỉ");
    if (data.isDefault)
      await tx.address.updateMany({
        where: { userId },
        data: { isDefault: false },
      });
    // địa chỉ mặc định chỉ đổi khi chọn địa chỉ khác làm mặc định
    return tx.address.update({
      where: { id },
      data: { ...data, isDefault: data.isDefault || current.isDefault },
    });
  });
}

export function remove(userId, id) {
  return prisma.$transaction(async (tx) => {
    const current = await tx.address.findFirst({ where: { id, userId } });
    if (!current) throw new AppError(404, "Không tìm thấy địa chỉ");
    await tx.address.delete({ where: { id } });
    if (current.isDefault) {
      const next = await tx.address.findFirst({
        where: { userId },
        orderBy: { id: "desc" },
      });
      if (next)
        await tx.address.update({
          where: { id: next.id },
          data: { isDefault: true },
        });
    }
  });
}
