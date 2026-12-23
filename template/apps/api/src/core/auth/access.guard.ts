import { HttpStatus, Injectable } from "@nestjs/common";
import type { CanActivate, ExecutionContext } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { AuthService } from "@thallesp/nestjs-better-auth";
import { fromNodeHeaders } from "better-auth/node";
import type { AuthInstance } from "#src/core/auth/auth.js";
import type { RequestWithSession } from "#src/core/auth/auth.types.js";
import { ALLOW_ANONYMOUS_KEY } from "#src/core/auth/decorator/allow-anonymous.decorator.js";
import { IS_EMAIL_VERIFIED_KEY } from "#src/core/auth/decorator/is-email-verified.decorator.js";
import { ROLES_KEY } from "#src/core/auth/decorator/roles.decorator.js";
import { AppException } from "#src/core/errors/app.exception.js";
import { ErrorCode } from "#src/core/errors/error-code.enum.js";
import { requestOf } from "#src/core/utils/request-of.util.js";
import type { UserRole } from "#src/generated/prisma/client.js";

/**
 * Single global authentication + authorization guard.
 *
 * Better Auth's own global guard is disabled (`disableGlobalAuthGuard: true`),
 * so this one guard both authenticates and authorizes — which guarantees
 * authentication runs *before* the app-specific checks, instead of relying on
 * the order two separate global guards happen to execute in.
 *
 * Flow:
 *
 * 1. Resolve the session and attach it — with the app's `customSession` fields —
 *    to `request.session`.
 * 2. `@AllowAnonymous()` routes stay reachable without a session (e.g. `/health`).
 *    Every other route requires a session (401 otherwise).
 * 3. Enforce email verification on `@IsEmailVerified()` routes.
 * 4. Enforce role membership on `@Roles(...)` routes.
 */
@Injectable()
export class AccessGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly authService: AuthService<AuthInstance>,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request: RequestWithSession = requestOf(context);

    const session = await this.authService.api.getSession({
      headers: fromNodeHeaders(request.headers),
    });
    request.session = session;

    if (this.metadata<boolean>(context, ALLOW_ANONYMOUS_KEY)) {
      return true;
    }

    if (!session) {
      throw new AppException(ErrorCode.UNAUTHORIZED, HttpStatus.UNAUTHORIZED);
    }

    if (this.metadata<boolean>(context, IS_EMAIL_VERIFIED_KEY) && !session.user.emailVerified) {
      throw new AppException(ErrorCode.EMAIL_NOT_VERIFIED, HttpStatus.FORBIDDEN);
    }

    const roles = this.metadata<UserRole[]>(context, ROLES_KEY);
    if (roles && !roles.some((role) => session.user.role.includes(role))) {
      throw new AppException(ErrorCode.INSUFFICIENT_ROLE, HttpStatus.FORBIDDEN);
    }

    return true;
  }

  /** What a decorator set on the route, else on its class. */
  private metadata<T>(context: ExecutionContext, key: string): T | undefined {
    return this.reflector.getAllAndOverride<T | undefined>(key, [
      context.getHandler(),
      context.getClass(),
    ]);
  }
}
