import * as catalog from "../services/catalog.service.js";
import { parseId } from "../utils/parseId.js";

export const categories = async (req, res) =>
  res.json(await catalog.listCategories());
export const brands = async (req, res) => res.json(await catalog.listBrands());

export const createCategory = async (req, res) =>
  res.status(201).json(await catalog.createCategory(req.body));
export const updateCategory = async (req, res) =>
  res.json(await catalog.updateCategory(parseId(req.params.id), req.body));
export async function deleteCategory(req, res) {
  await catalog.deleteCategory(parseId(req.params.id));
  res.status(204).end();
}
export const categoryImage = async (req, res) =>
  res.json(await catalog.setCategoryImage(parseId(req.params.id), req.file));

export const createBrand = async (req, res) =>
  res.status(201).json(await catalog.createBrand(req.body));
export const updateBrand = async (req, res) =>
  res.json(await catalog.updateBrand(parseId(req.params.id), req.body));
export async function deleteBrand(req, res) {
  await catalog.deleteBrand(parseId(req.params.id));
  res.status(204).end();
}
export const brandLogo = async (req, res) =>
  res.json(await catalog.setBrandLogo(parseId(req.params.id), req.file));
