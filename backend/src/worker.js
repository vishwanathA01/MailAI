import { bootstrap, shutdown } from "./bootstrap.js";
import { queueDriver } from "./queues/queueFactory.js";
import { logger } from "./utils/logger.js";

/** Standalone worker process for BullMQ deployments (scale it independently of the API). */
async function start() {
  await bootstrap({ role: "worker" });
  if (queueDriver() !== "bullmq") {
    logger.warn("REDIS_URL is not configured: a standalone worker cannot receive jobs from the API. Set REDIS_URL or run workers inside the API (default).");
  }
  const stop = async () => {
    await shutdown();
    process.exit(0);
  };
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
}

start().catch((err) => {
  logger.error(`Worker failed to start: ${err.message}`);
  process.exit(1);
});
