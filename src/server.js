import { app } from "./app.js";
import { env } from "./config/env.js";
import { prisma } from "./config/prisma.js";
import { redis } from "./config/redis.js";
import { initSocket } from "./socket.js";
import { startMailWorker } from "./queues/mail.queue.js";
import { startOrderWorker } from "./queues/order.queue.js";
import { startWishlistWorker } from "./queues/wishlist.queue.js";

const workers = [
  startMailWorker(),
  await startOrderWorker(),
  await startWishlistWorker(),
];

const server = app.listen(env.PORT, () => {
  console.log(`API chạy tại http://localhost:${env.PORT}/api/v1`);
});
const io = initSocket(server);
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    io.close(async () => {
      await Promise.all(workers.map((w) => w.close()));
      await prisma.$disconnect();
      redis.disconnect();
      process.exit(0);
    });
  });
}
