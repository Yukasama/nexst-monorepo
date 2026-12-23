import { buildSchema, parse, specifiedRules, validate } from "graphql";
import { depthLimit } from "#src/core/config/graphql-depth-limit.js";

const schema = buildSchema("type Query { a: Query, leaf: Int }");
const errors = (query: string) =>
  validate(schema, parse(query), [...specifiedRules, depthLimit(2)]).map((error) => error.message);

const TOO_DEEP = "'' exceeds maximum operation depth of 2";

describe("depthLimit", () => {
  it("accepts a query at the limit and rejects one below it", () => {
    expect(errors("{ a { a { leaf } } }")).toEqual([]);
    expect(errors("{ a { a { a { leaf } } } }")).toEqual([TOO_DEEP]);
  });

  it("counts the fields inside fragments", () => {
    expect(errors("{ a { ...F } } fragment F on Query { a { a { leaf } } }")).toEqual([TOO_DEEP]);
    expect(errors("{ a { ... on Query { a { a { leaf } } } } }")).toEqual([TOO_DEEP]);
  });

  it("ignores introspection", () => {
    expect(errors("{ __schema { types { fields { type { name } } } } }")).toEqual([]);
  });

  it("reports a fragment cycle instead of overflowing the stack", () => {
    expect(errors("{ ...F } fragment F on Query { ...F }")).toEqual([
      expect.stringContaining("Cannot spread fragment"),
    ]);
  });

  it("measures fragments that spread each other only once", () => {
    const depth = 40;
    const fragments = Array.from({ length: depth }, (_, index) => {
      const next = index + 1 === depth ? "leaf" : `...F${index + 1} ...F${index + 1}`;
      return `fragment F${index} on Query { ${next} }`;
    });

    expect(errors(`{ ...F0 } ${fragments.join(" ")}`)).toEqual([]);
  });
});
