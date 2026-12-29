import { Queue, Worker } from "bullmq";
import { redis } from "../config/redis.js";
import { sendMail } from "../services/mail.service.js";

const mailQueue = new Queue("mail", { connection: redis });

export const enqueueMail = (data) =>
  mailQueue.add("send", data, {
    attempts: 3,
    backoff: { type: "exponential", delay: 5000 },
    removeOnComplete: true,
    removeOnFail: 100,
  });

export function startMailWorker() {
  const worker = new Worker("mail", (job) => sendMail(job.data), {
    connection: redis,
  });
  worker.on("failed", (job, err) =>
    console.error("Gửi mail lỗi:", err.message),
  );
  return worker;
}
