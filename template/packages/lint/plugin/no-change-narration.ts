import type { Rule } from "./types.ts";

/** Comments that tell the story of an edit or stand in for code that isn't there. */
const NARRATION = [
  // "// Added a check for …", "// Changed to use …"
  /^(?:added|changed|fixed|modified|moved|refactored|removed|renamed|replaced|updated)\s+(?:a|an|the|this|to|from|for|so|because)\b/i,
  // "// Now uses …", "// Previously …", "// No longer …"
  /^now (?:also|correctly|handles?|properly|returns?|supports?|uses?)\b/i,
  /^(?:previously|formerly|no longer)\b/i,
  // "// NEW:", "// Fix:", "// Updated:"
  /^(?:added|bugfix|change|changed|fix|fixed|neu|new|removed|update|updated)\s*:/i,
  // "// …" alone, "// … existing code …", "// rest of the logic"
  /^(?:\.{3}|…)\s*$/,
  /\b(?:existing|rest of the|remaining|unchanged) (?:code|logic|implementation|props|cases|methods)\b/i,
  // German: "// Neu: …", "// Jetzt mit …", "// Vorher …", "// Geändert …"
  /^(?:angepasst|entfernt|ersetzt|früher|geändert|hinzugefügt|vorher)\b/i,
  /^(?:jetzt|nun) (?:auch|mit|ohne)\b/i,
];

/**
 * A comment explains the code as it is. What changed, what it used to do and
 * which code was left out belong in the commit message, not next to the code
 * the next reader has to understand.
 */
export const noChangeNarration: Rule = {
  create(context) {
    return {
      Program() {
        for (const comment of context.sourceCode.getAllComments()) {
          const text = comment.value.replace(/^[\s*]+/, "");
          if (NARRATION.some((pattern) => pattern.test(text))) {
            context.report({ messageId: "narration", node: comment });
          }
        }
      },
    };
  },
  meta: {
    docs: { description: "Comments describe the code, not the edit that made it." },
    messages: {
      narration:
        "This comment narrates an edit (or stands in for code). Describe what the code does and why, and leave the history to the commit message.",
    },
    type: "suggestion",
  },
};
