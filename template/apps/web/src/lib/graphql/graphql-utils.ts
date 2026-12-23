import { ClientError } from "graphql-request";
import type { useTranslations } from "next-intl";
import { isNetworkError } from "../network-error";

export type ApiErrorParams = Record<string, unknown>;

/**
 * A backend failure, carrying the machine-readable `code` the API returns
 * (never prose) plus any structured `params` for interpolation.
 *
 * `message` mirrors `code` so anything that still reads `.message` sees the
 * code rather than blank text, but display code should go through
 * `apiErrorMessage` (backed by the `ApiErrors` next-intl namespace) instead of
 * showing `.message` directly.
 */
export class ApiError extends Error {
  readonly code?: string;
  readonly params?: ApiErrorParams;

  constructor(code?: string, params?: ApiErrorParams) {
    super(code ?? "UNKNOWN_ERROR");
    this.name = "ApiError";
    this.code = code;
    this.params = params;
  }
}

/**
 * Translates an API error's `code` through the `ApiErrors` next-intl namespace,
 * falling back to `ApiErrors.defaultError` for a code without its own copy.
 *
 * @param t - `useTranslations("ApiErrors")` from the calling component
 * @param error - The error a mutation/query's `onError`/`error` carries
 */
export function apiErrorMessage(
  t: ReturnType<typeof useTranslations<"ApiErrors">>,
  error: null | undefined | { code?: string },
): string {
  const code = error?.code;
  return code && t.has(code) ? t(code) : t("defaultError");
}

/**
 * Builds the `ApiError` a `graphql-request` failure carries. A request that
 * never reached the API gets the client-side `NETWORK_ERROR` code; anything
 * else without a response error is codeless.
 */
export function toApiError(error: unknown): ApiError {
  if (isNetworkError(error)) return new ApiError("NETWORK_ERROR");

  const first = error instanceof ClientError ? error.response.errors?.[0] : undefined;
  const code = first?.extensions?.code as string | undefined;
  const params = first?.extensions?.params as ApiErrorParams | undefined;
  return new ApiError(code, params);
}
