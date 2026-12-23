import createMiddleware from "next-intl/middleware";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server"; // @if auth
import { guestOnlyRoutes, publicRoutes } from "./config/routes"; // @if auth
import { routing } from "./i18n/routing";
import { fetchSession } from "./lib/auth/session"; // @if auth
import { createCspContext } from "./lib/proxy-utils";

const i18nMiddleware = createMiddleware(routing);

export async function proxy(request: NextRequest) {
  const csp = createCspContext(request);
  const response = await handleRequest(request, csp.request);
  return csp.applyTo(response);
}

// @if auth
async function handleRequest(request: NextRequest, requestWithCsp: NextRequest) {
  const i18nResponse = i18nMiddleware(requestWithCsp);
  if (i18nResponse.status >= 300 && i18nResponse.status < 400) {
    return i18nResponse;
  }

  // A path without a locale was redirected above.
  const { pathname, search } = request.nextUrl;
  const [, locale, ...segments] = pathname.split("/");
  const route = `/${segments.join("/")}`;
  const session = await fetchSession(request.headers.get("cookie"));

  if (!session && !publicRoutes.includes(route)) {
    const signInUrl = new URL(`/${locale}/sign-in`, request.url);
    signInUrl.searchParams.set("returnTo", route + search);
    return NextResponse.redirect(signInUrl);
  }

  if (session && guestOnlyRoutes.includes(route)) {
    return NextResponse.redirect(new URL(`/${locale}/dashboard`, request.url));
  }

  return i18nResponse;
}
// @endif
// @if !auth
// function handleRequest(_request: NextRequest, requestWithCsp: NextRequest) {
//   return i18nMiddleware(requestWithCsp);
// }
// @endif

export const config = {
  matcher: [
    {
      missing: [
        { key: "next-router-prefetch", type: "header" },
        { key: "purpose", type: "header", value: "prefetch" },
      ],
      source: "/((?!api|_next|.*\\.[\\w]+$).*)",
    },
  ],
};
