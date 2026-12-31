import { env } from "../config/env.js";
import { enqueueMail } from "../queues/mail.queue.js";

const escapeHtml = (s) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export async function sendContact({
  fullName,
  email,
  phone,
  subject,
  message,
}) {
  await enqueueMail({
    to: env.CONTACT_EMAIL,
    replyTo: { email, name: fullName },
    subject: `[Liên hệ] ${subject}`,
    html: `
      <p><b>Họ tên:</b> ${escapeHtml(fullName)}</p>
      <p><b>Email:</b> ${escapeHtml(email)}</p>
      <p><b>Điện thoại:</b> ${phone || "Không có"}</p>
      <p style="white-space:pre-line">${escapeHtml(message)}</p>`,
  });
}
