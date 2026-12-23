import { noImplicitLocale } from "./no-implicit-locale.ts";
import { tester } from "./tester.ts";

tester.run("no-implicit-locale", noImplicitLocale, {
  invalid: [
    { code: `const a = views.toLocaleString();`, errors: 1 },
    { code: `const a = date.toLocaleDateString(undefined, { month: "short" });`, errors: 1 },
    { code: `const f = new Intl.NumberFormat();`, errors: 1 },
    { code: `const f = new Intl.DateTimeFormat(undefined, { hour: "2-digit" });`, errors: 1 },
  ],
  valid: [
    `const a = views.toLocaleString(locale);`,
    `const f = new Intl.NumberFormat(locale, { notation: "compact" });`,
    `const all = Intl.supportedValuesOf("timeZone");`,
    `const a = format.number(views);`,
  ],
});
