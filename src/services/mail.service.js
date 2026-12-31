import { env } from "../config/env.js";

export async function sendMail({ to, subject, html, replyTo }) {
  if (!env.BREVO_API_KEY) {
    if (env.NODE_ENV === "production") throw new Error("Thiếu BREVO_API_KEY");
    console.log(`\n[MAIL] ${to} | ${subject}\n${html}\n`);
    return;
  }
  const res = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: {
      "api-key": env.BREVO_API_KEY,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      sender: { email: env.MAIL_FROM, name: "Tiệm đồ thường" },
      to: [{ email: to }],
      subject,
      htmlContent: html,
      ...(replyTo && { replyTo }),
    }),
  });
  if (!res.ok) throw new Error(`Brevo ${res.status}: ${await res.text()}`);
}
