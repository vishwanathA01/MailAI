import { env } from "./config/environment.js";
import { connectDatabase, disconnectDatabase } from "./config/database.js";
import { connectRedis, disconnectRedis } from "./config/redis.js";
import { configureQueues, closeQueues, queueDriver } from "./queues/queueFactory.js";
import { registerAllWorkers } from "./workers/index.js";
import { registerEventHandlers } from "./events/eventHandlers.js";
import { startScheduler, stopScheduler } from "./services/automation/scheduler.js";
import { logger } from "./utils/logger.js";

/**
 * Shared startup for the API server and the standalone worker process.
 * Inline queues live in memory, so workers must run in the same process when Redis is absent.
 */
export async function bootstrap({ role = "api" } = {}) {
  await connectDatabase();
  const redis = await connectRedis();
  configureQueues(redis);
  registerEventHandlers();

  const runWorkers = role === "worker" || env.RUN_WORKERS || queueDriver() === "inline";
  if (runWorkers) {
    registerAllWorkers();
    logger.info(`Workers running in ${role} process (${queueDriver()} queues)`);
  }
  if (env.ENABLE_SCHEDULER && (role === "worker" || runWorkers)) startScheduler();
  return { runWorkers };
}

export async function shutdown() {
  stopScheduler();
  await closeQueues();
  await disconnectRedis();
  await disconnectDatabase();
}
