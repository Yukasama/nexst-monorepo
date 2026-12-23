import type { Session, User } from "better-auth";
import { headers } from "next/headers";
import { cache } from "react";
import { env } from "@/env";

/** What the API sends as JSON: dates arrive as strings. */
type Serialized<T> = { [K in keyof T]: T[K] extends Date ? string : T[K] };

type SessionResponse = null | {
  session: Serialized<Session>;
  /** The Better Auth user plus the fields the API's `customSession` plugin adds. */
  user: Serialized<User> & { role: string[] };
};

/**
 * Resolves the session behind a `Cookie` header against the API.
 *
 * Only the cookie is forwarded on purpose: passing the incoming request's headers
 * through would include its `Host`, which server-side fetch sends as-is and thereby
 * routes the call to the web host instead of the API.
 */
export async function fetchSession(cookie: null | string | undefined): Promise<SessionResponse> {
  if (!cookie) {
    return null;
  }

  try {
    const response = await fetch(`${env.NEXT_PUBLIC_API_URL}/api/auth/get-session`, {
      cache: "no-store",
      headers: { cookie },
      signal: AbortSignal.timeout(5000),
    });

    if (!response.ok) {
      return null;
    }

    return (await response.json()) as SessionResponse;
  } catch {
    return null;
  }
}

/** The current session in a server component, route handler or action, fetched once per request. */
export const getSession = cache(async (): Promise<SessionResponse> => {
  const headerStore = await headers();
  return fetchSession(headerStore.get("cookie"));
});
