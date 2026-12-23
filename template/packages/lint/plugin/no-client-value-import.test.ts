import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { noClientValueImport } from "./no-client-value-import.ts";
import { tester } from "./tester.ts";

const app = mkdtempSync(path.join(tmpdir(), "client-value-"));
mkdirSync(path.join(app, "src/sidebar"), { recursive: true });
writeFileSync(path.join(app, "package.json"), "{}");
writeFileSync(
  path.join(app, "src/sidebar/layout.tsx"),
  `// Sidebar shell\n"use client";\nexport const SIDEBAR_COOKIE = "sidebar";\nexport function Sidebar() {}\n`,
);
writeFileSync(
  path.join(app, "src/sidebar/constants.ts"),
  `export const SIDEBAR_COOKIE = "sidebar";\n`,
);

const page = path.join(app, "src/sidebar/page.tsx");
tester.run("no-client-value-import", noClientValueImport, {
  invalid: [
    {
      code: `import { Sidebar, SIDEBAR_COOKIE } from "./layout";`,
      errors: [{ messageId: "value" }],
      filename: page,
    },
    {
      code: `import { SIDEBAR_COOKIE as cookie } from "@/sidebar/layout";`,
      errors: [{ messageId: "value" }],
      filename: page,
      name: "@/ alias",
    },
  ],
  valid: [
    { code: `import { Sidebar, useSidebar } from "./layout";`, filename: page },
    { code: `import Layout from "./layout";`, filename: page },
    { code: `import type { SIDEBAR_COOKIE } from "./layout";`, filename: page },
    { code: `import { type SIDEBAR_COOKIE } from "./layout";`, filename: page },
    { code: `import { SIDEBAR_COOKIE } from "./constants";`, filename: page },
    {
      code: `"use client";\nimport { SIDEBAR_COOKIE } from "./layout";`,
      filename: page,
      name: "client modules get the real value",
    },
  ],
});
