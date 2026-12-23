import { mkdirSync, mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { type Field, readThroughFlows, report, unreadPaths } from "./graphql-unused-fields.ts";

let next = 0;
const field = (name: string, ...children: Field[]): Field => ({ children, index: next++, name });

describe("report", () => {
  const app = realpathSync(mkdtempSync(path.join(tmpdir(), "unused-fields-")));
  const write = (file: string, text: string) => {
    mkdirSync(path.dirname(path.join(app, file)), { recursive: true });
    writeFileSync(path.join(app, file), text);
  };
  const output = () => {
    const error = vi.spyOn(console, "error").mockReturnValue();
    const failed = report(app);
    const lines = error.mock.calls.flat().join("\n");
    error.mockRestore();
    return { failed, lines };
  };
  const source = "query Me { me { id role } }";

  it("passes an app without documents", () => {
    write("tsconfig.json", "{}");
    expect(output()).toEqual({ failed: false, lines: "" });
  });

  it("asks for codegen when a document has no types", () => {
    write(
      "src/me.ts",
      `import type { MeQuery } from "./generated/gql/graphql";
declare function graphql(source: string): unknown;
export const meQuery = graphql(\`${source}\`);
export const idOf = (data: MeQuery) => data.me.id;`,
    );
    write("src/generated/gql/gql.ts", JSON.stringify("query Me { me { id } }"));
    const { failed, lines } = output();
    expect(failed).toBe(true);
    expect(lines).toContain("pnpm run codegen");
    expect(lines).toContain("src/me.ts:3");
  });

  it("names unread fields, but not those of a document that is gone", () => {
    write("src/generated/gql/gql.ts", JSON.stringify(source));
    write(
      "src/generated/gql/graphql.ts",
      `export type MeQuery = { me: { id: string, role: string } };
export type GoneQuery = { gone: { secret: string } };`,
    );
    const { failed, lines } = output();
    expect(failed).toBe(true);
    expect(lines).toContain("src/me.ts:3  query Me\n    me.role");
    expect(lines).not.toContain("gone");
  });
});

describe("unreadPaths", () => {
  const user = field(
    "user",
    field("id"),
    field("name"),
    field("avatar", field("url"), field("size")),
  );

  it("names unread leaves under a read object", () => {
    const read = new Set(["avatar", "id", "url", "user"]);
    expect(unreadPaths(user, (f) => read.has(f.name))).toEqual(["user.name", "user.avatar.size"]);
  });

  it("collapses an object nobody reads into one finding", () => {
    const read = new Set(["id", "name", "user"]);
    expect(unreadPaths(user, (f) => read.has(f.name))).toEqual(["user.avatar"]);
  });

  it("keeps `id` when an object is read but none of its fields", () => {
    expect(unreadPaths(user, (f) => f.name === "user")).toEqual(["user.name", "user.avatar"]);
  });
});

describe("readThroughFlows", () => {
  it("reads a field through every flow that reaches a read field", () => {
    const read = new Set([3]);
    readThroughFlows(read, [
      { from: 1, to: 2 },
      { from: 2, to: 3 },
      { from: 4, to: 5 },
    ]);
    expect([...read].toSorted((a, b) => a - b)).toEqual([1, 2, 3]);
  });
});
