import { Category, Brand } from "../models/index.js";
import { AppError } from "../utils/AppError.js";
import { slugify } from "../utils/slug.js";
import { uploadBuffer } from "./media.service.js";

const byName = { orderBy: { name: "asc" } };

export const listCategories = () => Category.findMany(byName);
export const listBrands = () => Brand.findMany(byName);

export const createCategory = (data) =>
  Category.create({ data: { ...data, slug: slugify(data.name) } });

export function updateCategory(id, data) {
  if (data.parentId === id)
    throw new AppError(422, "Danh mục không thể là cha của chính nó");
  return Category.update({
    where: { id },
    data: { ...data, slug: slugify(data.name) },
  });
}

export const deleteCategory = (id) => Category.delete({ where: { id } });

export const createBrand = ({ name }) =>
  Brand.create({ data: { name, slug: slugify(name) } });
export const updateBrand = (id, { name }) =>
  Brand.update({ where: { id }, data: { name, slug: slugify(name) } });
export const deleteBrand = (id) => Brand.delete({ where: { id } });

async function setImage(model, id, file, folder, field) {
  if (!file) throw new AppError(422, "Chưa chọn ảnh");
  await model.findUniqueOrThrow({ where: { id } });
  const { url } = await uploadBuffer(file.buffer, folder);
  return model.update({ where: { id }, data: { [field]: url } });
}

export const setCategoryImage = (id, file) =>
  setImage(Category, id, file, "categories", "imageUrl");
export const setBrandLogo = (id, file) =>
  setImage(Brand, id, file, "brands", "logoUrl");
