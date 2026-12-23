import { noUiSeparator } from "./no-ui-separator.ts";
import { tester } from "./tester.ts";

tester.run("no-ui-separator", noUiSeparator, {
  invalid: [
    { code: `const a = <p>Question · 5 min</p>;`, errors: 1 },
    { code: `const a = <p title="Rank 1 • up 2" />;`, errors: 1 },
    { code: "const a = `${kind} · ${count}`;", errors: 1 },
    { code: `const a = parts.join(" · ");`, errors: 1 },
  ],
  valid: [
    `const a = <p>Question, 5 min</p>;`,
    `const symbols = [["·", "\\cdot"]];`,
    `// Question · 5 min\nconst a = 1;`,
    "const a = `${kind}, ${count}`;",
  ],
});
