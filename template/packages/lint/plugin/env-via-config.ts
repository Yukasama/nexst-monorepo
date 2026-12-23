import type { Rule } from "./types.ts";

/**
 * The environment is read and validated in one place (api: `src/core/config/`,
 * other apps: `src/env.ts`): a variable read anywhere else is undocumented,
 * unvalidated and easy to misspell. Code takes it from there (`ConfigService`,
 * `src/core/config/env.ts` before Nest exists, or `env`).
 */
export const envViaConfig: Rule = {
  create(context) {
    // Scripts, tests and tool configs outside src/ read their own environment.
    const { filename } = context;
    if (
      !filename.includes("/src/") ||
      filename.includes("/src/core/config/") ||
      filename.endsWith("/src/env.ts")
    )
      return {};

    return {
      MemberExpression(node) {
        const { object, property } = node;
        if (
          object.type === "Identifier" &&
          object.name === "process" &&
          property.type === "Identifier" &&
          property.name === "env"
        ) {
          context.report({ messageId: "env", node });
        }
      },
    };
  },
  meta: {
    docs: { description: "process.env is only read in the app's config." },
    messages: {
      env: "Read the environment through the app's config: in the api add the variable to the schema in src/core/config/app.config.ts (or env.ts for module setup), in other apps to src/env.ts, and take it from there.",
    },
    type: "suggestion",
  },
};
