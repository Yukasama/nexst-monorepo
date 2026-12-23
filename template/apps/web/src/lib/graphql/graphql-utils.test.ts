import { ClientError } from "graphql-request";
import { createTranslator } from "next-intl";
import { describe, expect, it } from "vitest";
import messages from "../../../messages/en.json";
import { apiErrorMessage, toApiError } from "./graphql-utils";

describe("toApiError", () => {
  it("maps a dropped connection to NETWORK_ERROR", () => {
    expect(toApiError(new TypeError("Failed to fetch")).code).toBe("NETWORK_ERROR");
  });

  it("reads the code and params from the first GraphQL error", () => {
    const response = {
      errors: [{ extensions: { code: "NOT_FOUND", params: { id: "1" } }, message: "NOT_FOUND" }],
      status: 200,
    } as unknown as ConstructorParameters<typeof ClientError>[0];
    const error = new ClientError(response, { query: "query { x }" });

    expect(toApiError(error)).toMatchObject({ code: "NOT_FOUND", params: { id: "1" } });
  });
});

describe("apiErrorMessage", () => {
  const catalog: Record<string, any> = messages;
  const t = createTranslator({ locale: "en", messages: catalog, namespace: "ApiErrors" });

  it("translates known codes", () => {
    expect(apiErrorMessage(t, { code: "UNAUTHORIZED" })).toBe(messages.ApiErrors.UNAUTHORIZED);
  });

  it("falls back for unknown or missing codes", () => {
    expect(apiErrorMessage(t, { code: "SOMETHING_NEW" })).toBe(messages.ApiErrors.defaultError);
    expect(apiErrorMessage(t, null)).toBe(messages.ApiErrors.defaultError);
  });
});
