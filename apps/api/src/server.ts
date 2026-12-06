import http from "node:http";
import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { logger } from "./config/logger.js";
import { prisma } from "./config/prisma.js";
import { initSocketServer } from "./sockets/index.js";

async function start() {
  await prisma.$connect();

  const app = createApp();
  const httpServer = http.createServer(app);
  initSocketServer(httpServer);

  const listenPort = env.PORT ?? env.API_PORT;
  httpServer.listen(listenPort, () => {
    logger.info({ port: listenPort, env: env.NODE_ENV }, "SwaadSetu API server listening");
  });

  const shutdown = async () => {
    logger.info("Shutting down SwaadSetu API server...");
    httpServer.close(async () => {
      await prisma.$disconnect();
      process.exit(0);
    });
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

start().catch((err) => {
  logger.error({ err }, "Failed to start API server");
  process.exit(1);
});
