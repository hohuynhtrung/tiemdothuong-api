import { Queue, Worker } from "bullmq";
import { redis } from "../config/redis.js";
import { env } from "../config/env.js";
import { checkPriceDrops } from "../services/wishlist.service.js";

const queue = new Queue("wishlist", { connection: redis });

export async function startWishlistWorker() {
  await queue.upsertJobScheduler(
    "price-drop",
    { every: (env.NODE_ENV === "production" ? 30 : 1) * 60_000 },
    { opts: { removeOnComplete: true, removeOnFail: 50 } },
  );
  const worker = new Worker("wishlist", checkPriceDrops, { connection: redis });
  worker.on("failed", (job, err) =>
    console.error("Job giảm giá lỗi:", err.message),
  );
  return worker;
}
