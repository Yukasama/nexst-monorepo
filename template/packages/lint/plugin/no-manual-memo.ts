import type { NodeOf, Rule } from "./types.ts";

const MEMO_HOOKS = new Set(["memo", "useCallback", "useMemo"]);

/**
 * The React Compiler memoizes values, callbacks and components on its own, so
 * `useMemo`, `useCallback` and `memo()` are noise next to it. Where a component
 * doesn't compile, the bailout is the bug to fix, not a reason to memoize by hand.
 * `memo(Component, areEqual)` stays: a custom comparison is something the compiler can't do.
 */
export const noManualMemo: Rule = {
  create(context) {
    const local = new Set<string>();
    const namespaces = new Set<string>();

    return {
      CallExpression(node) {
        const name = memoName(node, local, namespaces);
        if (!name || (name === "memo" && node.arguments.length > 1)) return;
        context.report({ data: { name }, messageId: "memo", node: node.callee });
      },
      ImportDeclaration(node) {
        if (node.source.value !== "react" || node.importKind === "type") return;
        for (const specifier of node.specifiers) {
          if (specifier.type !== "ImportSpecifier") {
            namespaces.add(specifier.local.name);
            continue;
          }
          const { imported } = specifier;
          const name = imported.type === "Identifier" ? imported.name : imported.value;
          if (MEMO_HOOKS.has(name)) local.add(specifier.local.name);
        }
      },
    };
  },
  meta: {
    docs: { description: "No useMemo, useCallback or memo() next to the React Compiler." },
    messages: {
      memo: "The React Compiler memoizes this already: write the plain value, function or component instead of `{{name}}`. If the component doesn't compile, fix the bailout.",
    },
    type: "suggestion",
  },
};

function memoName(
  { callee }: NodeOf<"CallExpression">,
  local: Set<string>,
  namespaces: Set<string>,
): null | string {
  if (callee.type === "Identifier") return local.has(callee.name) ? callee.name : null;
  if (
    callee.type === "MemberExpression" &&
    callee.object.type === "Identifier" &&
    namespaces.has(callee.object.name) &&
    callee.property.type === "Identifier" &&
    MEMO_HOOKS.has(callee.property.name)
  ) {
    return callee.property.name;
  }
  return null;
}
