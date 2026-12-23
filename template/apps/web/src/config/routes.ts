/** Routes (without locale) reachable without a session. Everything else redirects to sign-in. */
export const publicRoutes = [
  "/",
  "/sign-in",
  "/sign-up",
  "/recovery",
  "/reset-password",
  "/verify",
];

/** Pages a signed-in user is bounced away from (to the dashboard). */
export const guestOnlyRoutes = ["/sign-in", "/sign-up"];
