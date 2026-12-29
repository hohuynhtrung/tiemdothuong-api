import { env } from "../config/env.js";
import { AppError } from "../utils/AppError.js";

export async function generate({ system, contents, schema }) {
  if (!env.GEMINI_API_KEY) throw new AppError(503, "Chưa cấu hình AI");

  let res;
  try {
    res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${env.GEMINI_MODEL}:generateContent`,
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-goog-api-key": env.GEMINI_API_KEY,
        },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents,
          ...(schema && {
            generationConfig: {
              responseMimeType: "application/json",
              responseSchema: schema,
            },
          }),
        }),
        signal: AbortSignal.timeout(30000),
      },
    );
  } catch (err) {
    console.error("Gemini:", err.message);
    throw new AppError(502, "Không kết nối được AI, thử lại sau");
  }

  if (!res.ok) {
    console.error("Gemini:", res.status, await res.text());
    if (res.status === 429)
      throw new AppError(429, "AI đang hết lượt, thử lại sau");
    throw new AppError(502, "AI đang gặp lỗi, thử lại sau");
  }

  const data = await res.json();
  const text = data.candidates?.[0]?.content?.parts
    ?.filter((p) => !p.thought)
    .map((p) => p.text ?? "")
    .join("")
    .trim();
  if (!text) throw new AppError(502, "AI không trả về nội dung");
  return text;
}
