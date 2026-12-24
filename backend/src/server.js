import http from "node:http";
import { env } from "./config/environment.js";
import app from "./app.js";
import { bootstrap, shutdown } from "./bootstrap.js";
import { initSocket, closeSocket } from "./realtime/socket.js";
import { logger } from "./utils/logger.js";

async function start() {
  await bootstrap({ role: "api" });
  const server = http.createServer(app);
  await initSocket(server);

  server.on("error", (err) => {
    if (err.code === "EADDRINUSE") {
      logger.error(`Port ${env.PORT} is already in use. Set PORT in backend/.env (note: macOS AirPlay Receiver uses port 5000).`);
    } else {
      logger.error(`HTTP server error: ${err.message}`);
    }
    process.exit(1);
  });

  server.listen(env.PORT, () => logger.info(`MailPilot API listening on http://localhost:${env.PORT} (${env.NODE_ENV})`));

  let stopping = false;
  const stop = async (signal) => {
    if (stopping) return;
    stopping = true;
    logger.info(`${signal} received, shutting down`);
    await closeSocket();
    server.close();
    await shutdown();
    process.exit(0);
  };
  process.on("SIGINT", () => stop("SIGINT"));
  process.on("SIGTERM", () => stop("SIGTERM"));
}

process.on("unhandledRejection", (reason) => logger.error(`Unhandled rejection: ${reason?.stack || reason}`));

start().catch((err) => {
  logger.error(`Failed to start API: ${err.message}`);
  if (/ECONNREFUSED|querySrv|Server selection/i.test(err.message)) logger.error("Is MongoDB running? Check MONGODB_URI in backend/.env or run: docker compose up -d mongodb");
  process.exit(1);
});
