import jwt from "jsonwebtoken";
import { Server } from "socket.io";
import { env } from "./config/env.js";
import { send } from "./services/chat.service.js";
import { messageSchema } from "./validators/extra.js";

let ioRef;

export function pushToUsers(ids, body) {
  if (ids.length)
    ioRef?.to(ids.map((id) => `user:${id}`)).emit("notification:new", { body });
}

export function initSocket(server) {
  const io = new Server(server, {
    cors: { origin: [env.CLIENT_URL, env.ADMIN_URL] },
    maxHttpBufferSize: 1e4,
  });

  io.use((socket, next) => {
    try {
      const p = jwt.verify(socket.handshake.auth.token, env.JWT_ACCESS_SECRET, {
        algorithms: ["HS256"],
      });
      socket.data = { user: { id: Number(p.sub), role: p.role }, exp: p.exp };
      next();
    } catch {
      next(new Error("unauthorized"));
    }
  });

  const recent = new Map(); // chống spam: 20 tin mỗi 30 giây

  io.on("connection", (socket) => {
    const { user, exp } = socket.data;
    socket.join(user.role === "ADMIN" ? "admins" : `user:${user.id}`);
    // token hết hạn thì ngắt, client sẽ refresh rồi nối lại
    const timer = setTimeout(
      () => socket.disconnect(true),
      exp * 1000 - Date.now(),
    );
    socket.on("disconnect", () => clearTimeout(timer));

    socket.on("chat:send", async (payload, ack) => {
      if (typeof ack !== "function") return;
      const times = (recent.get(user.id) ?? []).filter(
        (t) => t > Date.now() - 30_000,
      );
      if (times.length >= 20)
        return ack({ error: "Bạn nhắn quá nhanh, đợi một chút" });
      recent.set(user.id, [...times, Date.now()]);

      const parsed = messageSchema.safeParse(payload);
      if (!parsed.success) return ack({ error: "Tin nhắn không hợp lệ" });
      try {
        const message = await send(user, parsed.data);
        io.to("admins")
          .to(`user:${message.customerId}`)
          .emit("chat:message", message);
        ack({ ok: true });
      } catch (err) {
        console.error("Chat:", err.message);
        ack({ error: "Không gửi được tin nhắn" });
      }
    });
  });
  ioRef = io;
  return io;
}
