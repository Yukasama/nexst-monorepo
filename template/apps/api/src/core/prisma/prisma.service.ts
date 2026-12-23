import { Injectable } from "@nestjs/common";
import type { OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { PrismaPg } from "@prisma/adapter-pg";
import type { AppConfig } from "#src/core/config/app.config.js";
import { handleError } from "#src/core/errors/error-handler.util.js";
import { ContextLogger } from "#src/core/logging/context-logger.js";
import { PrismaClient } from "#src/generated/prisma/client.js";
import type { Prisma } from "#src/generated/prisma/client.js";

/**
 * Prisma service for database access and lifecycle management.
 *
 * - Extends PrismaClient with NestJS lifecycle hooks
 * - Logs executed queries at `trace` level
 * - Provides health check functionality
 * - Handles connection management
 */
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleDestroy, OnModuleInit {
  constructor(
    cfg: ConfigService<AppConfig, true>,
    private readonly logger: ContextLogger,
  ) {
    const adapter = new PrismaPg({
      connectionString: cfg.get("db.url", { infer: true }),
    });

    super({
      adapter,
      errorFormat: "pretty",
      log: [
        { emit: "event", level: "query" },
        { emit: "event", level: "info" },
        { emit: "event", level: "warn" },
        { emit: "event", level: "error" },
      ],
    });

    this.$on("query" as never, (e: Prisma.QueryEvent) => {
      this.logger.trace({ duration: e.duration, query: e.query }, "Query executed");
    });
    for (const level of ["info", "warn", "error"] as const) {
      this.$on(level as never, (e: Prisma.LogEvent) => {
        this.logger[level](e.message);
      });
    }
  }

  /**
   * Checks database connectivity.
   *
   * @returns True if database is reachable, false otherwise
   */
  async isHealthy(): Promise<boolean> {
    try {
      await this.$queryRaw`SELECT 1`;
      return true;
    } catch (error: unknown) {
      this.logger.error({ error: handleError(error) }, "Database health check failed");
      return false;
    }
  }

  /**
   * Disconnects from database on module destruction.
   *
   * @returns A promise that resolves when disconnection is complete
   */
  async onModuleDestroy(): Promise<void> {
    try {
      await this.$disconnect();
      this.logger.info("Database connection closed");
    } catch (error: unknown) {
      this.logger.error({ error: handleError(error) }, "Error during database disconnect");
    }
  }

  /**
   * Connects to database on module initialization.
   *
   * @returns A promise that resolves when connection is established
   * @throws {Error} When database connection fails
   */
  async onModuleInit(): Promise<void> {
    try {
      await this.$connect();
      this.logger.info("Successfully connected to database");
    } catch (error: unknown) {
      this.logger.error({ error: handleError(error) }, "Failed to connect to database");
      throw error;
    }
  }
}
