import type { Node, NodeOf, Rule } from "./types.ts";

const LOCALE_METHODS = new Set(["toLocaleDateString", "toLocaleString", "toLocaleTimeString"]);
const INTL_FORMATTERS = new Set([
  "Collator",
  "DateTimeFormat",
  "DisplayNames",
  "DurationFormat",
  "ListFormat",
  "NumberFormat",
  "PluralRules",
  "RelativeTimeFormat",
  "Segmenter",
]);

/**
 * Without a locale, formatting follows the runtime: Node's on the server, the
 * browser's on the client. The app locale is ignored and the two renders can
 * disagree (hydration mismatch). Format through next-intl (`useFormatter`,
 * `getFormatter`) or pass the app locale (`useLocale()`).
 */
export const noImplicitLocale: Rule = {
  create(context) {
    const check = (node: NodeOf<"CallExpression"> | NodeOf<"NewExpression">) => {
      if (!isLocaleSensitive(node.callee)) return;
      const [locale] = node.arguments;
      if (locale && !isUndefined(locale)) return;
      context.report({ messageId: "locale", node });
    };

    return { CallExpression: check, NewExpression: check };
  },
  meta: {
    docs: { description: "Locale-sensitive formatting names its locale." },
    messages: {
      locale:
        "Without a locale this formats in the runtime's language (Node's on the server, the browser's on the client), not the app's. Use next-intl's `useFormatter`/`getFormatter`, or pass `useLocale()`.",
    },
    type: "problem",
  },
};

/** `value.toLocaleString(…)` or `Intl.DateTimeFormat(…)` and friends. */
function isLocaleSensitive(callee: Node): boolean {
  if (callee.type !== "MemberExpression" || callee.property.type !== "Identifier") return false;
  if (LOCALE_METHODS.has(callee.property.name)) return true;
  return (
    callee.object.type === "Identifier" &&
    callee.object.name === "Intl" &&
    INTL_FORMATTERS.has(callee.property.name)
  );
}

function isUndefined(node: Node): boolean {
  return node.type === "Identifier" && node.name === "undefined";
}
