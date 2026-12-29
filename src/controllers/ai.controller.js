import * as ai from "../services/ai.service.js";

export const chat = async (req, res) =>
  res.json(await ai.chat(req.body.messages));
export const description = async (req, res) =>
  res.json(await ai.describeProduct(req.body));
