import { SetMetadata } from "@nestjs/common";

/** The library's own key (it does not export it), so its `@AllowAnonymous()` works here too. */
export const ALLOW_ANONYMOUS_KEY = "PUBLIC";

/**
 * Allows unauthenticated (anonymous) access to a route or controller.
 *
 * The library's own global guard is disabled (`disableGlobalAuthGuard: true`), so
 * {@link AccessGuard} enforces this.
 */
export const AllowAnonymous = () => SetMetadata(ALLOW_ANONYMOUS_KEY, true);
