/**
 * Absolute URL to land on once signed in: the `returnTo` query param, or the dashboard.
 * Browser-only. Comparing the parsed origin rejects every spelling of another host
 * (`//evil.com`, `/\\evil.com`, a tab between the slashes, …).
 */
export function getReturnTo(): string {
  const { origin, search } = window.location;
  const url = URL.parse(new URLSearchParams(search).get("returnTo") ?? "/dashboard", origin);
  return url?.origin === origin ? url.href : `${origin}/dashboard`;
}
