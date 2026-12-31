import { sendContact } from "../services/contact.service.js";

export async function contact(req, res) {
  await sendContact(req.body);
  res.status(202).json({ message: "Đã gửi, shop sẽ phản hồi qua email" });
}
