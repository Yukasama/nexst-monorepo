import type { FastifyRequest } from "fastify";
import type { AuthInstance } from "#src/core/auth/auth.js";

export type RequestWithSession = FastifyRequest & {
  session?: null | UserSession;
};

export type SessionUser = UserSession["user"];

/**
 * The session as Better Auth resolves it, including the app fields the
 * `customSession` plugin in `auth.ts` adds. Derived, so the two cannot drift.
 */
export type UserSession = NonNullable<Awaited<ReturnType<AuthInstance["api"]["getSession"]>>>;
