import { Queue, Worker } from "bullmq";
import { redis } from "../config/redis.js";
import { cancelExpiredOrders } from "../services/order.service.js";

const orderQueue = new Queue("order", { connection: redis });

export async function startOrderWorker() {
  await orderQueue.upsertJobScheduler(
    "cancel-expired",
    { every: 5 * 60_000 },
    { opts: { removeOnComplete: true, removeOnFail: 50 } },
  );
  const worker = new Worker("order", cancelExpiredOrders, {
    connection: redis,
  });
  worker.on("failed", (job, err) =>
    console.error("Job hủy đơn lỗi:", err.message),
  );
  return worker;
}
