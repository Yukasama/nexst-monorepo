import type { Context, Node, NodeOf, Rule } from "./types.ts";

/** What on a mutation's result shows its error, or hands it to a caller that awaits it. */
const ERROR_MEMBERS = new Set(["error", "isError", "mutateAsync", "status"]);

/**
 * The query client's default `onError` only logs to the console: a mutation whose
 * error nobody reads fails silently, the button just stops spinning. It needs
 * `onError` (on `useMutation` or on the `mutate` call), or its `error`/`isError`
 * rendered.
 * A hook that returns the mutation, or code that passes it on, leaves that to
 * whoever receives it.
 */
export const mutationNeedsErrorHandling: Rule = {
  create(context) {
    return {
      CallExpression(node) {
        if (node.callee.type !== "Identifier" || node.callee.name !== "useMutation") return;
        if (hasOnError(node.arguments[0]) || isHandled(context, node)) return;
        context.report({ messageId: "unhandled", node: node.callee });
      },
    };
  },
  meta: {
    docs: { description: "Every useMutation shows its error to somebody." },
    messages: {
      unhandled:
        "Nothing reads this mutation's error, so a failure goes unnoticed. Add `onError` or render `error`/`isError`.",
    },
    type: "problem",
  },
};

function hasOnError(options: Node | undefined): boolean {
  return (
    options?.type === "ObjectExpression" &&
    options.properties.some(
      (property) =>
        property.type === "Property" &&
        property.key.type === "Identifier" &&
        property.key.name === "onError",
    )
  );
}

function isHandled(context: Context, call: NodeOf<"CallExpression">): boolean {
  const { parent } = call;
  // Returned from a custom hook: its caller handles the error.
  if (parent.type === "ReturnStatement" || parent.type === "ArrowFunctionExpression") return true;
  if (parent.type !== "VariableDeclarator") return false;

  if (parent.id.type === "ObjectPattern") {
    const keys = parent.id.properties.map((property) =>
      property.type === "Property" && property.key.type === "Identifier" ? property.key.name : null,
    );
    // A rest element keeps the error around; it is handled wherever that goes.
    if (keys.some((key) => key === null || ERROR_MEMBERS.has(key))) return true;
  }

  return context.sourceCode.getDeclaredVariables(parent).some((variable) =>
    variable.references.some((reference) => {
      if (!reference.isRead()) return false;
      const use = reference.identifier.parent;
      // `mutate(value, { onError })` from a destructured mutation.
      if (use.type === "CallExpression") return hasOnError(use.arguments[1]);
      // Passed on as a whole (`<Form mutation={save} />`): the receiver decides.
      if (use.type !== "MemberExpression") return parent.id.type === "Identifier";
      if (use.property.type === "Identifier" && ERROR_MEMBERS.has(use.property.name)) return true;
      // `save.mutate(value, { onError })`.
      const outer = use.parent;
      return outer.type === "CallExpression" && hasOnError(outer.arguments[1]);
    }),
  );
}
