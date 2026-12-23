import type { Rule } from "./types.ts";

const DIRECTIVE = /^\s*(?:eslint|oxlint)-disable(?:-next-line|-line)?\s(.*)$/s;

/**
 * Rules (without their plugin prefix, which has several spellings) whose findings
 * always have a real fix, so switching them off only hides the bug.
 */
const NEVER = new Set([
  "exhaustive-deps",
  "no-explicit-any",
  "no-floating-promises",
  "rules-of-hooks",
  "validated-input-field",
]);

/**
 * A disable comment is a claim that the rule is wrong here, so it says why
 * (`-- reason`). Some rules may never be switched off: their fix is always the
 * better code (`useEffectEvent` instead of skipping `exhaustive-deps`).
 */
export const disableNeedsReason: Rule = {
  create(context) {
    return {
      Program() {
        for (const comment of context.sourceCode.getAllComments()) {
          const match = DIRECTIVE.exec(comment.value);
          if (!match) continue;
          const [rules = "", reason = ""] = match[1].split(/\s--\s/, 2);
          const never = rules
            .split(/[\s,]+/)
            .filter(Boolean)
            .find((rule) => NEVER.has(rule.slice(rule.lastIndexOf("/") + 1)));
          if (never) {
            context.report({ data: { rule: never }, messageId: "never", node: comment });
          } else if (!reason.trim()) {
            context.report({ messageId: "reason", node: comment });
          }
        }
      },
    };
  },
  meta: {
    docs: { description: "Disable comments give a reason; some rules are never disabled." },
    messages: {
      never:
        "`{{rule}}` is never switched off: fix the code (for exhaustive-deps, read changing values through `useEffectEvent`).",
      reason:
        "Say why the rule is wrong here: `// oxlint-disable-next-line rule -- reason`. If there is no good reason, fix the code instead.",
    },
    type: "suggestion",
  },
};
