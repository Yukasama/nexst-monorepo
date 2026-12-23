import { isOrdered, unwrap } from "./calls.ts";
import type { Context, Node, NodeOf, Rule } from "./types.ts";

/**
 * Two awaited calls in a row where the second doesn't use the first one's result
 * wait for each other for nothing: `const a = await f(); const b = await g();`
 * takes f + g, `Promise.all([f(), g()])` takes max(f, g).
 */
export const noSequentialAwait: Rule = {
  create(context) {
    const check = (statements: readonly Node[]) => {
      for (let index = 1; index < statements.length; index++) {
        const previous = statements[index - 1];
        const current = statements[index];
        if (!previous || !current) continue;
        const first = awaitedCall(previous);
        const second = awaitedCall(current);
        if (!first || !second) continue;
        if (isOrdered(first) || isOrdered(second)) continue;
        if (usesBindingsOf(context, previous, current)) continue;
        context.report({
          data: { name: describe(current) },
          messageId: "parallel",
          node: current,
        });
      }
    };

    return {
      BlockStatement: (node) => check(node.body),
      Program: (node) => check(node.body),
      StaticBlock: (node) => check(node.body),
      SwitchCase: (node) => check(node.consequent),
    };
  },
  meta: {
    docs: {
      description: "Independent awaits in a row should run together with Promise.all.",
    },
    messages: {
      parallel:
        "{{name}} doesn't use the result of the await before it, but still waits for it. Start both at once with Promise.all, or disable this line with the reason the order matters.",
    },
    type: "suggestion",
  },
};

/** The call in `const x = await call()`, or null for any other statement. */
function awaitedCall(statement: Node): NodeOf<"CallExpression"> | null {
  if (statement.type !== "VariableDeclaration" || statement.declarations.length !== 1) return null;
  const init = statement.declarations[0]?.init;
  if (init?.type !== "AwaitExpression") return null;
  const argument = unwrap(init.argument);
  return argument.type === "CallExpression" ? argument : null;
}

/** `` `total` `` for `const total = …`, "This await" for destructuring. */
function describe(statement: Node): string {
  if (statement.type === "VariableDeclaration") {
    const id = statement.declarations[0]?.id;
    if (id?.type === "Identifier") return `\`${id.name}\``;
  }
  return "This await";
}

function usesBindingsOf(context: Context, previous: Node, current: Node): boolean {
  const [start, end] = current.range;
  return context.sourceCode.getDeclaredVariables(previous).some((variable) =>
    variable.references.some(({ identifier }) => {
      const [refStart] = identifier.range;
      return refStart >= start && refStart < end;
    }),
  );
}
