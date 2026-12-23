import type { Node, NodeOf } from "./types.ts";

/**
 * Method names that change state or guard what follows (`createUser`, `assertAccess`,
 * `send`): their order is the point, so they are never asked to run in parallel.
 */
const ORDERED_VERBS = [
  "add",
  "announce",
  "append",
  "apply",
  "assert",
  "authorize",
  "award",
  "cancel",
  "chmod",
  "claim",
  "clear",
  "close",
  "commit",
  "connect",
  "consume",
  "copy",
  "create",
  "decrement",
  "del",
  "delete",
  "destroy",
  "disconnect",
  "drop",
  "emit",
  "enqueue",
  "ensure",
  "exec",
  "execute",
  "expire",
  "finish",
  "flush",
  "grant",
  "guard",
  "hdel",
  "hset",
  "import",
  "incr",
  "increment",
  "insert",
  "invalidate",
  "lock",
  "lpush",
  "mark",
  "mkdir",
  "move",
  "mutate",
  "notify",
  "open",
  "patch",
  "persist",
  "post",
  "publish",
  "purge",
  "push",
  "put",
  "record",
  "recover",
  "register",
  "release",
  "remove",
  "rename",
  "replace",
  "require",
  "reset",
  "revoke",
  "rm",
  "rmdir",
  "rollback",
  "rpush",
  "sadd",
  "save",
  "send",
  "set",
  "sign",
  "spawn",
  "srem",
  "start",
  "stop",
  "store",
  "submit",
  "sync",
  "track",
  "transaction",
  "transition",
  "truncate",
  "unlink",
  "unlock",
  "update",
  "upload",
  "upsert",
  "validate",
  "verify",
  "write",
  "zadd",
  "zrem",
];

/** Method names that only read: in a loop, each turn waiting for the last is an N+1. */
const READ_VERBS = [
  "aggregate",
  "count",
  "exists",
  "fetch",
  "find",
  "get",
  "list",
  "load",
  "lookup",
  "query",
  "read",
  "resolve",
  "search",
  "stat",
];

/** Interactive Prisma transactions run on one connection: Promise.all gains nothing there. */
const TRANSACTION_CLIENTS = new Set(["trx", "tx"]);

export function calleeName(callee: Node): null | string {
  const node = unwrap(callee);
  if (node.type === "Identifier") return node.name;
  if (node.type === "MemberExpression" && node.property.type === "Identifier") {
    return node.property.name;
  }
  return null;
}

/** Whether the call changes state or guards what follows, so its order is the point. */
export function isOrdered(call: NodeOf<"CallExpression">): boolean {
  const name = calleeName(call.callee);
  // `await Promise.all([mkdir(), stat()])` is as ordered as its most ordered part.
  if (rootName(call.callee) === "Promise") {
    const [list] = call.arguments;
    return (
      list?.type === "ArrayExpression" &&
      list.elements.some((element) => {
        const inner = element && unwrap(element);
        return inner?.type === "CallExpression" && isOrdered(inner);
      })
    );
  }
  if (name && ORDERED_VERBS.some((verb) => startsWithWord(name.replace(/^\$/, ""), verb))) {
    return true;
  }
  if (TRANSACTION_CLIENTS.has(rootName(call.callee) ?? "")) return true;
  // graphql-request: `client.request(updateNoteMutation, …)`.
  return call.arguments.some((arg) => arg.type === "Identifier" && arg.name.endsWith("Mutation"));
}

/** Whether the call reads by its name (`findUser`, `getMany`, `stat`) and isn't ordered for another reason. */
export function isRead(call: NodeOf<"CallExpression">): boolean {
  const name = calleeName(call.callee);
  return (
    name !== null &&
    READ_VERBS.some((verb) => startsWithWord(name.replace(/^\$/, ""), verb)) &&
    !isOrdered(call)
  );
}

export function unwrap(node: Node): Node {
  if (
    node.type === "ChainExpression" ||
    node.type === "TSNonNullExpression" ||
    node.type === "TSAsExpression" ||
    node.type === "TSSatisfiesExpression" ||
    node.type === "ParenthesizedExpression"
  ) {
    return unwrap(node.expression);
  }
  return node;
}

function rootName(callee: Node): null | string {
  const node = unwrap(callee);
  if (node.type === "Identifier") return node.name;
  if (node.type === "MemberExpression") return rootName(node.object);
  if (node.type === "CallExpression") return rootName(node.callee);
  return null;
}

/** `create` matches `create` and `createUser`, not `created` or `creator`. */
function startsWithWord(name: string, verb: string): boolean {
  if (!name.startsWith(verb)) return false;
  const next = name.charAt(verb.length);
  return next === "" || (next >= "A" && next <= "Z");
}
