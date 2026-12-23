import type { ExecutionContext } from "@nestjs/common";
import { GqlExecutionContext } from "@nestjs/graphql";
import type { GqlContextType } from "@nestjs/graphql";
import type { FastifyRequest } from "fastify";

/** The HTTP request behind a REST or GraphQL handler. */
export function requestOf(context: ExecutionContext): FastifyRequest {
  return context.getType<GqlContextType>() === "graphql"
    ? GqlExecutionContext.create(context).getContext<{ req: FastifyRequest }>().req
    : context.switchToHttp().getRequest<FastifyRequest>();
}
