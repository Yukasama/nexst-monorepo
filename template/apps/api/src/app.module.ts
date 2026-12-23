import type { ApolloDriverConfig } from "@nestjs/apollo";
import { Module } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config"; // @if auth
// import { ConfigModule } from "@nestjs/config"; // @if !auth
import { APP_FILTER, APP_GUARD } from "@nestjs/core";
import { GraphQLModule } from "@nestjs/graphql";
import { ThrottlerModule } from "@nestjs/throttler";
import { AuthModule } from "@thallesp/nestjs-better-auth"; // @if auth
import { AccessGuard } from "#src/core/auth/access.guard.js"; // @if auth
import { createAuth } from "#src/core/auth/auth.js"; // @if auth
import { loadConfig } from "#src/core/config/app.config.js";
import type { AppConfig } from "#src/core/config/app.config.js"; // @if auth
import { isProduction } from "#src/core/config/env.js";
import { graphqlConfig } from "#src/core/config/graphql.config.js";
import { CatchEverythingFilter } from "#src/core/errors/catch-everything-exception.filter.js";
import { HealthModule } from "#src/core/health/health.module.js";
import { LoggingModule } from "#src/core/logging/logging.module.js";
import { MailModule } from "#src/core/mail/mail.module.js"; // @if auth
import { MailService } from "#src/core/mail/mail.service.js"; // @if auth
import { PrismaModule } from "#src/core/prisma/prisma.module.js";
import { PrismaService } from "#src/core/prisma/prisma.service.js"; // @if auth
import { R2Module } from "#src/core/r2/r2.module.js"; // @if r2
import { RateLimitGuard } from "#src/core/throttler/rate-limit.guard.js";
import { QueueModule } from "#src/queue/queue.module.js"; // @if worker
import { UserModule } from "#src/user/user.module.js"; // @if auth

/**
 * Root NestJS module
 */
@Module({
  imports: [
    GraphQLModule.forRoot<ApolloDriverConfig>(graphqlConfig),
    LoggingModule,
    ConfigModule.forRoot({ isGlobal: true, load: [loadConfig] }),
    ThrottlerModule.forRoot([{ limit: 100, skipIf: () => !isProduction(), ttl: 10_000 }]),
    PrismaModule,
    HealthModule,
    // @if auth
    MailModule,
    AuthModule.forRootAsync({
      disableGlobalAuthGuard: true,
      imports: [ConfigModule, PrismaModule, MailModule],
      inject: [PrismaService, ConfigService, MailService],
      useFactory: (
        prisma: PrismaService,
        cfg: ConfigService<AppConfig, true>,
        mail: MailService,
      ) => ({
        auth: createAuth(
          prisma,
          {
            auth: cfg.get("auth", { infer: true }),
            security: cfg.get("security", { infer: true }),
          },
          mail,
        ),
      }),
    }),
    UserModule,
    // @endif
    // @if r2
    R2Module,
    // @endif
    // @if worker
    QueueModule,
    // @endif
  ],
  providers: [
    { provide: APP_GUARD, useClass: RateLimitGuard },
    { provide: APP_GUARD, useClass: AccessGuard }, // @if auth
    { provide: APP_FILTER, useClass: CatchEverythingFilter },
  ],
})
export class AppModule {}
