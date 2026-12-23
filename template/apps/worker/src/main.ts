import { createGracefulShutdown } from "#src/lib/graceful-shutdown.ts";
import { logger } from "#src/lib/logger.ts";
import { redis } from "#src/worker/redis.ts";
import { createWorker } from "#src/worker/worker.ts";

const worker = createWorker(redis);
const gracefulShutdown = createGracefulShutdown(worker, redis);

const handleShutdown = (signal: string) => {
  void gracefulShutdown(signal).catch((error: unknown) => {
    logger.error({ error }, "Error during shutdown");
  });
};

process.once("SIGINT", () => handleShutdown("SIGINT"));

process.once("SIGTERM", () => handleShutdown("SIGTERM"));
