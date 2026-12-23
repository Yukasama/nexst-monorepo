import type { NextResponse } from "next/server";
import { NextRequest } from "next/server";
import { generateCspHeader } from "@/config/csp";

/**
 * Generates a per-request nonce + CSP and returns the request to hand to the
 * next middleware (so Next.js nonces its own scripts) plus a helper that stamps
 * the same header on the response.
 */
export function createCspContext(request: NextRequest) {
  const nonce = crypto.randomUUID().replaceAll("-", "");
  const cspHeader = generateCspHeader({ nonce });
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("Content-Security-Policy", cspHeader);

  return {
    applyTo(response: NextResponse) {
      response.headers.set("Content-Security-Policy", cspHeader);
      return response;
    },
    request: new NextRequest(request, { headers: requestHeaders }),
  };
}
