import { describe, expect, it } from "vitest";
import type { AuthError } from "@/lib/auth/auth-client";
import { authErrorMessage } from "./auth-error";

describe("authErrorMessage", () => {
  const t = (key: string) => `translated:${key}`;

  it("replaces the browser wording of a dropped connection with translated copy", () => {
    const error = new TypeError("NetworkError when attempting to fetch resource.");
    expect(authErrorMessage(error as unknown as AuthError, t)).toBe("translated:networkError");
  });

  it("translates a known code", () => {
    const error: AuthError = {
      code: "USER_ALREADY_EXISTS",
      message: "x",
      status: 422,
      statusText: "",
    };
    expect(authErrorMessage(error, t)).toBe("translated:emailAlreadyExists");
  });

  it("shows the server's message for any other failure", () => {
    const error: AuthError = { message: "Too many attempts", status: 429, statusText: "" };
    expect(authErrorMessage(error, t)).toBe("Too many attempts");
  });

  it("falls back to the generic error when there is no message", () => {
    const error: AuthError = { status: 500, statusText: "" };
    expect(authErrorMessage(error, t)).toBe("translated:defaultError");
  });
});
