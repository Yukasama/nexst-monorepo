import type { Node, Rule } from "./types.ts";

const SEPARATOR = /[·•]/;
/** Outside JSX only a separator between words counts, not a lone `·` (a symbol). */
const SPACED_SEPARATOR = /\s[·•]\s/;

/**
 * UI copy doesn't string facts together with `·` or `•` ("Question · 5 min"):
 * drop what isn't needed, or separate properly with an element, a line or a sentence.
 */
export const noUiSeparator: Rule = {
  create(context) {
    const check = (node: Node, text: null | string | undefined) => {
      if (!text) return;
      const pattern = inJsx(node) ? SEPARATOR : SPACED_SEPARATOR;
      if (pattern.test(text)) context.report({ messageId: "separator", node });
    };

    return {
      JSXText: (node) => check(node, node.value),
      Literal: (node) => check(node, typeof node.value === "string" ? node.value : null),
      TemplateElement: (node) => check(node, node.value.cooked),
    };
  },
  meta: {
    docs: { description: "No · or • as separators in UI text." },
    messages: {
      separator:
        "No · or • between facts in UI text. Leave out what isn't needed, or separate it properly: own element or badge, own line, an icon, or a sentence with a comma.",
    },
    type: "suggestion",
  },
};

function inJsx(node: Node): boolean {
  for (let current: Node | null = node; current; current = current.parent) {
    if (current.type === "JSXElement" || current.type === "JSXFragment") return true;
  }
  return false;
}
