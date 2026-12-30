import { z } from "zod";
import * as users from "../services/user.service.js";
import * as addresses from "../services/address.service.js";
import { changePassword } from "../services/auth.service.js";
import { sendSession } from "./auth.controller.js";

const parseId = (req) =>
  z.coerce.number().int().positive().parse(req.params.id);

export const counts = async (req, res) =>
  res.json(await users.getCounts(req.user.id));

export const me = async (req, res) =>
  res.json(await users.getProfile(req.user.id));
export const updateMe = async (req, res) =>
  res.json(await users.updateProfile(req.user.id, req.body));
export const avatar = async (req, res) =>
  res.json(await users.updateAvatar(req.user.id, req.file));
export const password = async (req, res) =>
  sendSession(req, res, await changePassword(req.user.id, req.body));

export const listAddresses = async (req, res) =>
  res.json(await addresses.list(req.user.id));
export const createAddress = async (req, res) =>
  res.status(201).json(await addresses.create(req.user.id, req.body));
export const updateAddress = async (req, res) =>
  res.json(await addresses.update(req.user.id, parseId(req), req.body));
export async function deleteAddress(req, res) {
  await addresses.remove(req.user.id, parseId(req));
  res.status(204).end();
}
