import { afterEach, describe, expect, it, vi } from "vitest";
import { getReturnTo } from "./return-to";

const ORIGIN = "https://example.com";

function returnTo(value?: string) {
  const search = value === undefined ? "?foo=bar" : `?returnTo=${encodeURIComponent(value)}`;
  vi.stubGlobal("window", { location: { origin: ORIGIN, search } });
  return getReturnTo();
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("getReturnTo", () => {
  it("resolves a path on this site, with its query", () => {
    expect(returnTo("/settings?tab=1")).toBe(`${ORIGIN}/settings?tab=1`);
  });

  it("defaults to the dashboard", () => {
    expect(returnTo()).toBe(`${ORIGIN}/dashboard`);
  });

  it.each([
    "//evil.com",
    "/\\evil.com",
    "/\t/evil.com",
    "https://evil.com",
    "javascript:alert(1)",
    "//",
  ])("rejects %j", (value) => {
    expect(returnTo(value)).toBe(`${ORIGIN}/dashboard`);
  });
});
