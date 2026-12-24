import { Server } from "socket.io";
import { resolveAuthContext } from "../middleware/authenticate.js";
import { isAllowedOrigin } from "../config/cors.js";
import { getRedis, createRedisClient } from "../config/redis.js";
import { logger } from "../utils/logger.js";

const CHANNEL = "mailpilot:realtime";
let io = null;
let publisher = null;
let subscriber = null;

/** Attaches Socket.IO to the HTTP server. Clients authenticate with their access token. */
export async function initSocket(httpServer) {
  io = new Server(httpServer, {
    path: "/socket.io",
    cors: { origin: (origin, cb) => cb(null, isAllowedOrigin(origin)), credentials: true },
  });

  io.use(async (socket, next) => {
    try {
      const { token, organizationId } = socket.handshake.auth || {};
      if (!token) return next(new Error("Authentication required"));
      socket.data.ctx = await resolveAuthContext(token, organizationId);
      return next();
    } catch (err) {
      return next(new Error(err.message || "Unauthorized"));
    }
  });

  io.on("connection", (socket) => {
    const { user, orgId } = socket.data.ctx;
    socket.join(`org:${orgId}`);
    socket.join(`user:${user.id}`);
    socket.emit("connected", { userId: user.id, organizationId: orgId });
  });

  // Fan in events published by standalone worker processes.
  subscriber = createRedisClient();
  if (subscriber) {
    await subscriber.subscribe(CHANNEL);
    subscriber.on("message", (_channel, raw) => {
      try {
        const { room, event, payload } = JSON.parse(raw);
        io.to(room).emit(event, payload);
      } catch (err) {
        logger.warn(`Bad realtime message: ${err.message}`);
      }
    });
  }
  return io;
}

function emit(room, event, payload) {
  if (io) {
    io.to(room).emit(event, payload);
    return;
  }
  // Worker process without a socket server: relay through Redis to the API process.
  const redis = getRedis();
  if (!redis) return;
  if (!publisher) publisher = redis.duplicate();
  publisher.publish(CHANNEL, JSON.stringify({ room, event, payload })).catch(() => {});
}

export const emitToOrg = (organizationId, event, payload = {}) => emit(`org:${organizationId}`, event, payload);
export const emitToUser = (userId, event, payload = {}) => emit(`user:${userId}`, event, payload);

export async function closeSocket() {
  if (io) await new Promise((r) => io.close(() => r()));
  io = null;
  if (subscriber) await subscriber.quit().catch(() => {});
  if (publisher) await publisher.quit().catch(() => {});
  subscriber = publisher = null;
}
