import { calleeName, isRead, unwrap } from "./calls.ts";
import type { Node, Rule } from "./types.ts";

/**
 * Like ESLint's no-await-in-loop, but only where the loop gains from running in
 * parallel: reads like `await findUser(id)` for every id (by the call's name).
 * Writes, transaction calls, Promise.all batches and retry or fallback loops
 * (an await in a `try`, or `return await`) stay sequential on purpose.
 */
export const noAwaitInLoop: Rule = {
  create(context) {
    return {
      AwaitExpression(node) {
        const loop = enclosingLoop(node);
        if (!loop) return;
        const call = unwrap(node.argument);
        // Awaiting a promise that already runs starts nothing new.
        if (call.type !== "CallExpression") return;
        const name = calleeName(call.callee);
        if (name === null || !isRead(call) || isBatch(call.callee)) return;
        if (node.parent.type === "ReturnStatement" || inTry(node, loop)) return;
        context.report({ data: { name }, messageId: "loop", node });
      },
    };
  },
  meta: {
    docs: { description: "Independent reads in a loop should run together with Promise.all." },
    messages: {
      loop: "Each `{{name}}` call waits for the one before it, one per loop turn. Start them all and await them together with Promise.all, or disable this line with the reason they have to run in order.",
    },
    type: "suggestion",
  },
};

/** The loop whose body runs the await each turn, within the same function. */
function enclosingLoop(node: Node): Node | null {
  let child = node;
  for (let current = node.parent; current; current = current.parent) {
    switch (current.type) {
      case "ArrowFunctionExpression":
      case "FunctionDeclaration":
      case "FunctionExpression":
        return null;
      case "DoWhileStatement":
      case "ForInStatement":
      case "ForStatement":
      case "WhileStatement":
        if (current.body === child) return current;
        break;
      case "ForOfStatement":
        // `for await` reads a stream in order.
        if (current.body === child) return current.await ? null : current;
        break;
      default:
        break;
    }
    child = current;
  }
  return null;
}

/** Inside a `try` in the loop: a retry, or the next fallback after a failure. */
function inTry(node: Node, loop: Node): boolean {
  let child = node;
  for (let current = node.parent; current && current !== loop; current = current.parent) {
    if (current.type === "TryStatement" && current.block === child) return true;
    child = current;
  }
  return false;
}

/** `Promise.all(batch)` in a loop is a deliberate concurrency limit. */
function isBatch(callee: Node): boolean {
  const node = unwrap(callee);
  return (
    node.type === "MemberExpression" &&
    node.object.type === "Identifier" &&
    node.object.name === "Promise"
  );
}
