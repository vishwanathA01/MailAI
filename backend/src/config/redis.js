import IORedis from "ioredis";
import { env } from "./environment.js";
import { logger } from "../utils/logger.js";

let connection = null;

/**
 * Connects to Redis when REDIS_URL is configured. Returns null when Redis is
 * not configured or unreachable so the platform can fall back to in-process queues.
 */
export async function connectRedis(url = env.REDIS_URL) {
  if (!url) {
    logger.info("REDIS_URL not set: using in-process job queues");
    return null;
  }
  const client = new IORedis(url, { maxRetriesPerRequest: null, lazyConnect: true, connectTimeout: 3000 });
  client.on("error", (err) => logger.warn(`Redis error: ${err.message}`));
  try {
    await client.connect();
    await client.ping();
    connection = client;
    logger.info("Redis connected: using BullMQ job queues");
    return client;
  } catch (err) {
    logger.warn(`Redis unreachable (${err.message}): using in-process job queues`);
    client.disconnect();
    return null;
  }
}

export function getRedis() {
  return connection;
}

export function createRedisClient() {
  return connection ? connection.duplicate() : null;
}

export async function disconnectRedis() {
  if (connection) {
    await connection.quit().catch(() => connection.disconnect());
    connection = null;
  }
}
