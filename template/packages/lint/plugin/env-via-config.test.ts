import { envViaConfig } from "./env-via-config.ts";
import { tester } from "./tester.ts";

tester.run("env-via-config", envViaConfig, {
  invalid: [
    {
      code: `const a = process.env.NODE_ENV === "production";`,
      errors: 1,
      filename: "/app/src/mail/mail.service.ts",
    },
    { code: `const { PORT } = process.env;`, errors: 1, filename: "/app/src/main.ts" },
    {
      code: `const base = new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000");`,
      errors: 1,
      filename: "/web/src/config/metadata.ts",
    },
  ],
  valid: [
    {
      code: `const env = schema.parse(process.env);`,
      filename: "/app/src/core/config/app.config.ts",
    },
    { code: `const a = config.get("mail");`, filename: "/app/src/mail/mail.service.ts" },
    { code: `const url = process.env.DATABASE_URL;`, filename: "/app/prisma.config.ts" },
    { code: `const env = createEnv({ runtimeEnv: process.env });`, filename: "/web/src/env.ts" },
  ],
});
