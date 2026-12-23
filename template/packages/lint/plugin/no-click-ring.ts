import type { Node, Rule } from "./types.ts";

/**
 * `focus:ring-*` also draws its ring after a mouse click on a button, tab or card,
 * where it reads like a glitch. `focus-visible:` shows it to keyboard users only,
 * and in text fields either way.
 */
export const noClickRing: Rule = {
  create(context) {
    const check = (node: Node, text: null | string | undefined) => {
      const ring = text?.split(/\s+/).find(isClickRing);
      if (ring) context.report({ data: { ring }, messageId: "ring", node });
    };

    return {
      Literal: (node) => check(node, typeof node.value === "string" ? node.value : null),
      TemplateElement: (node) => check(node, node.value.cooked),
    };
  },
  meta: {
    docs: { description: "Focus rings use focus-visible:, not focus:." },
    messages: {
      ring: "`{{ring}}` also shows after a mouse click. Use `focus-visible:` so only keyboard users see the ring.",
    },
    type: "suggestion",
  },
};

/** `focus:ring-2`, `md:focus:ring-ring/40`; `focus:ring-0` takes a ring away. */
function isClickRing(className: string): boolean {
  const variants = className.split(":");
  const utility = variants.pop() ?? "";
  return variants.includes("focus") && /^ring(?!-0$)(?:-|$)/.test(utility);
}
