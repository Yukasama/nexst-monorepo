import helmet from "@fastify/helmet";
import { ConfigService } from "@nestjs/config";
import type { NestFastifyApplication } from "@nestjs/platform-fastify";
import type { AppConfig } from "#src/core/config/app.config.js";
import { isDevelopment } from "#src/core/config/env.js";

/**
 * Configures security middleware for the application.
 *
 * @param app - The NestJS application instance
 */
export async function addSecurity(app: NestFastifyApplication) {
  const cfg = app.get(ConfigService<AppConfig, true>);
  const security = cfg.get("security", { infer: true });

  app.enableCors({
    allowedHeaders: security.allowedHeaders,
    credentials: security.credentials,
    methods: security.allowedMethods,
    origin: security.allowedOrigins,
  });
  await app.register(helmet, { contentSecurityPolicy: !isDevelopment() });
}
