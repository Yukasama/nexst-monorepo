import { noChangeNarration } from "./no-change-narration.ts";
import { tester } from "./tester.ts";

const after = (comment: string) => `${comment}\nconst a = 1;`;

tester.run("no-change-narration", noChangeNarration, {
  invalid: [
    { code: after("// Added a check for empty lists"), errors: 1 },
    { code: after("// Now uses the shared helper"), errors: 1 },
    { code: after("// Previously this ran twice"), errors: 1 },
    { code: after("// NEW: retry on timeout"), errors: 1 },
    { code: after("// ... existing code ..."), errors: 1 },
    { code: after("// ..."), errors: 1 },
    { code: after("/* rest of the implementation unchanged */"), errors: 1 },
    { code: after("// Jetzt mit Cache"), errors: 1 },
    { code: after("// Neu: Retry bei Timeout"), errors: 1 },
  ],
  valid: [
    after("// Removed users stay in the history."),
    after("// The list is empty until the first entry is added."),
    after("/** Users added by an admin skip the review. */"),
    after("// Snapshot now and again after the flush."),
    after("// ...the problem takes the rest along."),
    after("// Now [b], [a], the table."),
    after("// Neue Einträge zuerst."),
  ],
});
