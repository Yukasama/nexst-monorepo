import type { AuthError } from "@/lib/auth/auth-client";
import { isNetworkError } from "@/lib/network-error";

/** Better Auth codes with their own copy in `Auth.Errors`. */
const MESSAGE_KEYS: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: "invalidCredentials",
  USER_ALREADY_EXISTS: "emailAlreadyExists",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: "emailAlreadyExists",
};

/**
 * Copy for an auth failure. A dropped connection gets its own text, since the
 * browser's wording for it ("NetworkError when attempting to fetch resource.")
 * means nothing to the user. A code without copy shows the server's message,
 * then the generic error.
 *
 * @param error - What the auth client threw or returned
 * @param tErrors - `useTranslations('Auth.Errors')` from the calling component
 */
export function authErrorMessage(error: AuthError, tErrors: (key: string) => string): string {
  if (isNetworkError(error)) return tErrors("networkError");
  const key = MESSAGE_KEYS[error.code ?? ""];
  return key ? tErrors(key) : error.message || tErrors("defaultError");
}
