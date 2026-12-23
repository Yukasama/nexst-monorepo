import { API_URL, graphql } from "#tests/helpers/api.js";

describe("app (e2e)", () => {
  describe("health", () => {
    it("is ready", async () => {
      const response = await fetch(`${API_URL}/health`);

      expect(response.status).toBe(200);
    });

    it("is live", async () => {
      const response = await fetch(`${API_URL}/health/live`);

      expect(response.status).toBe(200);
      await expect(response.json()).resolves.toMatchObject({ status: "ok" });
    });
  });

  describe("graphql", () => {
    it("answers the public health query", async () => {
      const { data, errors } = await graphql<{ health: boolean }>("query { health }");

      expect(errors).toBeUndefined();
      expect(data?.health).toBe(true);
    });

    it("rejects malformed input with a machine-readable code", async () => {
      const { errors } = await graphql("query { doesNotExist }");

      expect(errors?.[0]?.extensions?.code).toBe("GRAPHQL_VALIDATION_FAILED");
    });
  });
});
