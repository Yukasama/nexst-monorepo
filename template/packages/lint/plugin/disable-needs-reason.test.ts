import { disableNeedsReason } from "./disable-needs-reason.ts";
import { tester } from "./tester.ts";

tester.run("disable-needs-reason", disableNeedsReason, {
  invalid: [
    {
      code: `// oxlint-disable-next-line typescript/no-non-null-assertion\nconst a = b!;`,
      errors: 1,
    },
    {
      code: `// eslint-disable-next-line sonarjs/cognitive-complexity --\nfunction f() {}`,
      errors: 1,
    },
    { code: `/* oxlint-disable security/detect-object-injection */\nconst a = 1;`, errors: 1 },
    {
      code: `// oxlint-disable-next-line react-hooks/exhaustive-deps -- run once on mount\nconst a = 1;`,
      errors: [{ messageId: "never" }],
    },
    {
      code: `// eslint-disable-next-line @typescript-eslint/no-explicit-any -- no types\nconst a = 1;`,
      errors: [{ messageId: "never" }],
    },
  ],
  valid: [
    `// oxlint-disable-next-line typescript/no-non-null-assertion -- a group has an entry\nconst a = b!;`,
    `/* oxlint-disable security/detect-object-injection -- keys are typed */\nconst a = 1;`,
    `// oxlint-enable security/detect-object-injection\nconst a = 1;`,
    `// disable the button while saving\nconst a = 1;`,
  ],
});
