import { SetMetadata } from "@nestjs/common";
import type { UserRole } from "#src/generated/prisma/client.js";

/** The library's own key, so a route marked with its `@Roles()` is enforced too. */
export const ROLES_KEY = "ROLES";

/**
 * Restricts a route to users holding at least one of the given {@link UserRole}s.
 * Roles are additive: a user matches if any of their roles is listed.
 *
 * The library's own global guard is disabled (`disableGlobalAuthGuard: true`), so
 * {@link AccessGuard} enforces this.
 *
 * @example
 * ```typescript
 * @Roles(UserRole.ADMIN)
 * @Mutation(() => Boolean)
 * purgeCache() { ... }
 * ```
 */
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);
