import { Module } from "@nestjs/common";
import { TerminusModule } from "@nestjs/terminus";
import { HealthController } from "#src/core/health/health.controller.js";
import { HealthResolver } from "#src/core/health/health.resolver.js";

/**
 * Module exposing standard health and readiness endpoints.
 */
@Module({
  controllers: [HealthController],
  imports: [TerminusModule],
  providers: [HealthResolver],
})
export class HealthModule {}
