import { defineConfig } from "oxfmt";
import { baseOxfmtConfig } from "./oxfmt.ts";
import { baseIgnorePatterns } from "./oxlint.ts";

export default defineConfig({
  ...baseOxfmtConfig,
  ignorePatterns: baseIgnorePatterns,
});
