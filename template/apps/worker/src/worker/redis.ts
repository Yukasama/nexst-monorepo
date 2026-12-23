import { createRedisConnectionOptions } from "@nexst/queues";
import { Redis } from "ioredis";
import { env } from "#src/env.ts";
import { logger } from "#src/lib/logger.ts";

export const redis = new Redis(
  createRedisConnectionOptions({
    host: env.REDIS_HOST,
    port: env.REDIS_PORT,
  }),
);

redis.on("connect", () => {
  logger.info("Connected to Redis");
});
redis.on("error", (error) => {
  logger.error({ error }, "Redis connection error");
});
