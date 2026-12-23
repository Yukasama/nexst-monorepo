import { Injectable } from "@nestjs/common";
import type { ExecutionContext } from "@nestjs/common";
import { ThrottlerGuard } from "@nestjs/throttler";
import type { FastifyRequest } from "fastify";
import { requestOf } from "#src/core/utils/request-of.util.js";

/** Enforces the `ThrottlerModule` limit per handler and client IP, over REST and GraphQL. */
@Injectable()
export class RateLimitGuard extends ThrottlerGuard {
  protected override getRequestResponse(context: ExecutionContext) {
    return { ...super.getRequestResponse(context), req: requestOf(context) };
  }

  /** Behind Cloudflare `req.ip` is the edge's, shared by many clients. */
  protected override getTracker(req: FastifyRequest): Promise<string> {
    return super.getTracker({ ip: req.headers["cf-connecting-ip"] ?? req.ip });
  }
}
