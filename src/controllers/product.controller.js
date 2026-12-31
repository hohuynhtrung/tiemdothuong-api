import * as products from "../services/product.service.js";
import { listQuerySchema } from "../validators/catalog.js";
import { parseId } from "../utils/parseId.js";

export const home = async (req, res) => res.json(await products.home());
export const list = async (req, res) =>
  res.json(await products.list(listQuerySchema.parse(req.query)));
export const detail = async (req, res) =>
  res.json(await products.detail(req.params.slug));

export const adminList = async (req, res) =>
  res.json(await products.adminList(listQuerySchema.parse(req.query)));
export const adminDetail = async (req, res) =>
  res.json(await products.adminDetail(parseId(req.params.id)));
export const create = async (req, res) =>
  res.status(201).json(await products.create(req.body));
export const update = async (req, res) =>
  res.json(await products.update(parseId(req.params.id), req.body));
export async function remove(req, res) {
  await products.remove(parseId(req.params.id));
  res.status(204).end();
}
export const addImages = async (req, res) =>
  res
    .status(201)
    .json(await products.addImages(parseId(req.params.id), req.files));
export async function removeImage(req, res) {
  await products.removeImage(
    parseId(req.params.id),
    parseId(req.params.imageId),
  );
  res.status(204).end();
}

export const restore = async (req, res) =>
  res.json(await products.restore(parseId(req.params.id)));
