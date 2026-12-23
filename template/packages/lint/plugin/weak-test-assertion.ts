import path from "node:path";
import { calleeName } from "./calls.ts";
import type { Node, NodeOf, Rule } from "./types.ts";

/** Matchers that pass for almost any value: `toBeDefined()` holds for `{}` and for `0`. */
const WEAK = new Set(["toBeDefined", "toBeTruthy"]);
/**
 * Weak only negated: `.not.toBeNull()` holds for an error object too. `.not.toThrow()`
 * stays: for a check that throws or returns nothing, it is the whole contract.
 */
const WEAK_NEGATED = new Set(["toBeNull", "toBeUndefined"]);

/**
 * A test proves something only if a wrong result fails it. Tests whose only
 * checks are "it exists" or "it was called" pass for broken code, and a test
 * that mocks the module it tests checks the mock.
 */
export const weakTestAssertion: Rule = {
  create(context) {
    const subject = path.basename(context.filename).replace(/\.(?:spec|test|e2e-spec)\.tsx?$/, "");
    /** The checks of each test being walked, innermost last. */
    const tests: { checks: NodeOf<"CallExpression">[]; node: NodeOf<"CallExpression"> }[] = [];

    return {
      CallExpression(node) {
        if (expectOf(node)) tests.at(-1)?.checks.push(node);
        else if (isTest(node)) tests.push({ checks: [], node });
        else if (isViMock(node) && mocks(node, subject)) {
          context.report({ messageId: "mockSubject", node });
        }
      },
      "CallExpression:exit"(node: NodeOf<"CallExpression">) {
        if (tests.at(-1)?.node !== node) return;
        const { checks } = tests.pop() ?? { checks: [] };
        if (checks.length > 0 && checks.every(isWeak)) {
          context.report({ messageId: "weak", node: node.callee });
        }
      },
    };
  },
  meta: {
    docs: { description: "Tests check results, not existence, and don't mock their subject." },
    messages: {
      mockSubject:
        "This test mocks the module it tests, so it checks the mock. Mock its dependencies instead.",
      weak: "Every check in this test passes for almost any value (defined, truthy, called, a literal). Assert the actual result: `toBe`, `toEqual`, `toHaveBeenCalledWith`.",
    },
    type: "problem",
  },
};

/** The `expect(…)` call a matcher hangs off, or null when it isn't a matcher. */
function expectOf(call: NodeOf<"CallExpression">): NodeOf<"CallExpression"> | null {
  let target: Node = call.callee;
  while (target.type === "MemberExpression") target = target.object;
  if (target.type !== "CallExpression" || target === call) return null;
  return calleeName(target.callee) === "expect" ? target : null;
}

/** `it("…", () => …)` or `test("…", () => …)`. */
function isTest(call: NodeOf<"CallExpression">): boolean {
  const name = calleeName(call.callee);
  const body = call.arguments.at(-1);
  return (
    (name === "it" || name === "test") &&
    (body?.type === "ArrowFunctionExpression" || body?.type === "FunctionExpression")
  );
}

function isViMock({ callee }: NodeOf<"CallExpression">): boolean {
  return (
    callee.type === "MemberExpression" &&
    callee.object.type === "Identifier" &&
    callee.object.name === "vi" &&
    calleeName(callee) === "mock"
  );
}

function isWeak(call: NodeOf<"CallExpression">): boolean {
  const matcher = calleeName(call.callee);
  if (!matcher || call.callee.type !== "MemberExpression") return false;
  const negated =
    call.callee.object.type === "MemberExpression" && calleeName(call.callee.object) === "not";
  const tautology = expectOf(call)?.arguments[0]?.type === "Literal";
  if (tautology) return true;
  if (matcher === "toHaveBeenCalled") return !negated;
  return negated ? WEAK_NEGATED.has(matcher) : WEAK.has(matcher);
}

/** Whether `vi.mock("./x.service.ts")` mocks `x.service.spec.ts`'s own subject. */
function mocks(call: NodeOf<"CallExpression">, subject: string): boolean {
  const [target] = call.arguments;
  if (target?.type !== "Literal" || typeof target.value !== "string") return false;
  return path.basename(target.value).replace(/\.[cm]?[jt]sx?$/, "") === subject;
}
