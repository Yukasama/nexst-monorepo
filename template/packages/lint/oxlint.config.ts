import { defineConfig } from "oxlint";
import base, { baseIgnorePatterns } from "./oxlint.ts";

export default defineConfig({
  extends: [base],
  ignorePatterns: baseIgnorePatterns,
  overrides: [
    {
      files: ["plugin/**"],
      rules: {
        // Rules read the files they resolve; paths come from the linted source.
        "security/detect-non-literal-fs-filename": "off",
      },
    },
    {
      // A command-line tool: it reads the sources of the app it is pointed at, its test writes one.
      files: ["graphql-unused-fields*.ts"],
      rules: {
        "security/detect-non-literal-fs-filename": "off",
      },
    },
    {
      // The rule's own patterns and samples are the comments it looks for.
      files: ["plugin/no-change-narration*.ts"],
      rules: {
        "local/no-change-narration": "off",
      },
    },
  ],
});
