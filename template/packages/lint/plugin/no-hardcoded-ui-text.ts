import type { Node, Rule } from "./types.ts";

/** Attributes a user reads or hears, unlike `className` or `href`. */
const TEXT_ATTRIBUTES = new Set([
  "alt",
  "aria-description",
  "aria-label",
  "aria-placeholder",
  "aria-roledescription",
  "aria-valuetext",
  "label",
  "placeholder",
  "title",
]);

/** Names, units and key caps that read the same in every locale. */
const NEUTRAL = new Set(["ESC", "GitHub", "Google", "https", "PDF", "px"]);

const WORD = /\p{L}{2,}/gu;

/**
 * Every text a user reads comes from `messages/*.json`
 * through `t()`. A literal in JSX, a text attribute or a toast shows up in one
 * language for everyone.
 */
export const noHardcodedUiText: Rule = {
  create(context) {
    const check = (node: Node, text: string) => {
      const words = text.match(WORD) ?? [];
      if (words.every((word) => NEUTRAL.has(word))) return;
      const shown = text.trim().replaceAll(/\s+/g, " ").slice(0, 40);
      context.report({ data: { text: shown }, messageId: "literal", node });
    };

    return {
      CallExpression(node) {
        if (!isToast(node.callee)) return;
        const [message] = node.arguments;
        if (message) checkExpression(message, check);
      },
      JSXAttribute(node) {
        if (node.name.type !== "JSXIdentifier" || !TEXT_ATTRIBUTES.has(node.name.name)) return;
        const { value } = node;
        if (value?.type === "Literal") check(value, value.value);
        if (value?.type === "JSXExpressionContainer") checkExpression(value.expression, check);
      },
      JSXExpressionContainer(node) {
        if (node.parent.type !== "JSXAttribute") checkExpression(node.expression, check);
      },
      JSXText(node) {
        check(node, node.value);
      },
    };
  },
  meta: {
    docs: { description: "UI text comes from the message files, not from literals." },
    messages: {
      literal:
        "“{{text}}” is shown in one language for everyone. Put it in messages/*.json (all locales) and read it with `t()`.",
    },
    type: "problem",
  },
};

function checkExpression(node: Node, check: (node: Node, text: string) => void) {
  if (node.type === "Literal" && typeof node.value === "string") check(node, node.value);
  if (node.type === "TemplateLiteral") {
    const text = node.quasis.map((quasi) => quasi.value.cooked ?? "").join(" ");
    check(node, text);
  }
}

/** `toast("…")` and `toast.error("…")`. */
function isToast(callee: Node): boolean {
  if (callee.type === "Identifier") return callee.name === "toast";
  return (
    callee.type === "MemberExpression" &&
    callee.object.type === "Identifier" &&
    callee.object.name === "toast"
  );
}
