import type { NodeOf, Rule } from "./types.ts";

/**
 * `fetch` has no timeout: a server that never answers holds the request, the job
 * and its memory forever. Every call passes a `signal` (`AbortSignal.timeout(ms)`
 * or the caller's own).
 */
export const fetchNeedsSignal: Rule = {
  create(context) {
    return {
      CallExpression(node) {
        if (!isFetch(node)) return;
        const init = node.arguments[1];
        // A variable or spread may carry the signal; only literal objects are checked.
        if (init && (init.type !== "ObjectExpression" || init.properties.some(passesSignal))) {
          return;
        }
        context.report({ messageId: "signal", node });
      },
    };
  },
  meta: {
    docs: { description: "Every fetch passes an AbortSignal." },
    messages: {
      signal:
        "fetch without a signal waits forever if the other side never answers. Pass `signal: AbortSignal.timeout(ms)` (or the caller's signal).",
    },
    type: "problem",
  },
};

function isFetch({ callee }: NodeOf<"CallExpression">): boolean {
  if (callee.type === "Identifier") return callee.name === "fetch";
  return (
    callee.type === "MemberExpression" &&
    callee.object.type === "Identifier" &&
    callee.object.name === "globalThis" &&
    callee.property.type === "Identifier" &&
    callee.property.name === "fetch"
  );
}

function passesSignal(property: NodeOf<"ObjectExpression">["properties"][number]): boolean {
  if (property.type === "SpreadElement") return true;
  const { key } = property;
  return (
    (key.type === "Identifier" && key.name === "signal") ||
    (key.type === "Literal" && key.value === "signal")
  );
}
