import { Query, Resolver } from "@nestjs/graphql";
import { AllowAnonymous } from "#src/core/auth/decorator/allow-anonymous.decorator.js"; // @if auth
import { PrismaService } from "#src/core/prisma/prisma.service.js";

@Resolver()
export class HealthResolver {
  constructor(private readonly prisma: PrismaService) {}

  /** Whether the database answers. A GraphQL schema also needs at least one query to start. */
  @AllowAnonymous() // @if auth
  @Query(() => Boolean)
  health(): Promise<boolean> {
    return this.prisma.isHealthy();
  }
}
