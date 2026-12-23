import { ValidationPipe } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import type { NestFastifyApplication } from "@nestjs/platform-fastify";
import { FastifyAdapter } from "@nestjs/platform-fastify";
import { Logger } from "nestjs-pino";
import { AppModule } from "#src/app.module.js";
import { addSecurity } from "#src/core/bootstrap/security.js";
import { addSwagger } from "#src/core/bootstrap/swagger.js";
import { isDevelopment, port } from "#src/core/config/env.js";
import { validationExceptionFactory } from "#src/core/errors/validation-exception.factory.js";

async function bootstrap() {
  // The API only runs behind an ingress, so the client's IP is in `X-Forwarded-For`.
  const adapter = new FastifyAdapter({ trustProxy: true });
  const app = await NestFactory.create<NestFastifyApplication>(AppModule, adapter, {
    // @if auth
    // Better Auth parses its own request bodies.
    bodyParser: false,
    // @endif
  });

  await addSecurity(app);
  app.useLogger(app.get(Logger));

  app.useGlobalPipes(
    new ValidationPipe({
      exceptionFactory: validationExceptionFactory,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
      whitelist: true,
    }),
  );

  if (isDevelopment()) {
    addSwagger(app);
  }

  app.enableShutdownHooks();
  await app.listen(port(), "0.0.0.0");
}

await bootstrap();
