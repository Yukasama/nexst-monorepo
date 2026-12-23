import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { cp, mkdir, readdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Credentials } from "./credentials.ts";
import { FEATURE_NAMES, FEATURES, type FeatureName } from "./features.ts";
import { applyMarkers, type Features, hasMarkers } from "./markers.ts";

export type GenerateOptions = {
  /** Written into the dev `.env` files; see credentials.ts. */
  credentials?: Credentials;
  /** Registry owner for ghcr.io images, e.g. a GitHub user or org. */
  owner: string;
  /** Production domain; the web app runs on it, the API on `api.<domain>`. */
  domain: string;
  features: Record<FeatureName, boolean>;
  /** Package scope / slug, e.g. `my-app`. */
  name: string;
  targetDir: string;
  templateDir: string;
};

/** Never copied from the template: build output, caches, and local env files with secrets. */
const SKIP = new Set([
  ".env",
  ".env.development",
  ".next",
  ".turbo",
  "coverage",
  "dist",
  "generated",
  "node_modules",
  "playwright-report",
  "storybook-static",
  "test-results",
]);

/** Whether a template path belongs in a generated project (and in the published package). */
export function isTemplateFile(file: string): boolean {
  return !SKIP.has(path.basename(file)) && !file.endsWith(".tsbuildinfo");
}

const BINARY = /\.(?:png|jpe?g|gif|webp|ico|woff2?|ttf|pdf|zip)$/i;

export const NAME_PATTERN = /^[a-z][a-z0-9-]*[a-z0-9]$/;

export function toTitle(name: string): string {
  return name
    .split("-")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

/**
 * Replaces the template's placeholder tokens: `nexst` (slug), `nexst_` (SQL-safe
 * slug), `Nexst` (display name), `your-org`, `example.com`.
 */
export function replaceTokens(
  text: string,
  options: Pick<GenerateOptions, "domain" | "name" | "owner">,
) {
  const replacements: Record<string, string> = {
    // The CLI's own name stays.
    "create-nexst-monorepo": "create-nexst-monorepo",
    "example.com": options.domain,
    Nexst: toTitle(options.name),
    nexst: options.name,
    nexst_: `${options.name.replaceAll("-", "_")}_`,
    "your-org": options.owner,
  };
  // One pass, so a name that itself contains a token is not replaced again.
  return text.replace(
    /create-nexst-monorepo|nexst_|nexst|Nexst|your-org|example\.com/g,
    (token) => replacements[token],
  );
}

export async function generate(options: GenerateOptions): Promise<void> {
  if (!NAME_PATTERN.test(options.name)) {
    throw new Error(`Invalid project name "${options.name}" (lowercase letters, digits, dashes)`);
  }
  if (existsSync(options.targetDir) && (await readdir(options.targetDir)).length > 0) {
    throw new Error(`${options.targetDir} already exists and is not empty`);
  }

  await mkdir(options.targetDir, { recursive: true });
  await cp(options.templateDir, options.targetDir, {
    filter: isTemplateFile,
    recursive: true,
  });

  // npm strips .gitignore from published packages, so the packed template ships _gitignore.
  for (const file of await walk(options.targetDir)) {
    if (path.basename(file) === "_gitignore") {
      await rename(file, path.join(path.dirname(file), ".gitignore"));
    }
  }

  const disabled = FEATURE_NAMES.filter((feature) => !options.features[feature]);
  for (const feature of disabled) {
    await removeFeature(options.targetDir, feature);
  }

  const r2AccountId = options.credentials?.r2AccountId;
  const allOn: Features = Object.fromEntries(FEATURE_NAMES.map((feature) => [feature, true]));
  for (const file of await walk(options.targetDir)) {
    if (BINARY.test(file)) continue;
    const original = await readFile(file, "utf8");
    const resolved = hasMarkers(original)
      ? applyMarkers(original, options.features, allOn, path.relative(options.targetDir, file))
      : original;
    let replaced = replaceTokens(resolved, options);
    if (r2AccountId) replaced = replaced.replaceAll("<account-id>", r2AccountId);
    if (replaced !== original) await writeFile(file, replaced);
  }

  await writeEnvFiles(options);
}

async function removeFeature(root: string, feature: FeatureName): Promise<void> {
  const manifest = FEATURES[feature];

  for (const target of manifest.paths) {
    await rm(path.join(root, target), { force: true, recursive: true });
  }

  for (const [file, edits] of Object.entries(manifest.packages ?? {})) {
    const full = path.join(root, file);
    if (!existsSync(full)) continue;
    const pkg = JSON.parse(await readFile(full, "utf8")) as Record<string, Record<string, string>>;
    for (const [section, names] of Object.entries(edits) as [string, string[]][]) {
      for (const name of names) delete pkg[section]?.[name];
    }
    await writeFile(full, `${JSON.stringify(pkg, null, 2)}\n`);
  }

  for (const [file, keys] of Object.entries(manifest.jsonKeys ?? {})) {
    const full = path.join(root, file);
    if (!existsSync(full)) continue;
    const json = JSON.parse(await readFile(full, "utf8")) as Record<string, unknown>;
    for (const key of keys) deleteKey(json, key.split("."));
    await writeFile(full, `${JSON.stringify(json, null, 2)}\n`);
  }
}

function deleteKey(object: Record<string, unknown>, [head, ...rest]: string[]): void {
  if (rest.length === 0) {
    delete object[head];
    return;
  }
  const child = object[head];
  if (child && typeof child === "object") deleteKey(child as Record<string, unknown>, rest);
}

/**
 * Turns every `.env.example` into the git-ignored file the dev scripts (root: docker
 * compose) load, with a fresh auth secret and the credentials entered at init.
 */
async function writeEnvFiles(options: GenerateOptions): Promise<void> {
  const targets: Record<string, string> = {
    ".": ".env",
    "apps/api": ".env.development",
    "apps/web": ".env",
    "apps/worker": ".env",
  };
  const credentials = options.credentials ?? {};
  const values: Record<string, string | undefined> = {
    BETTER_AUTH_SECRET: randomBytes(32).toString("base64"),
    GOOGLE_CLIENT_ID: credentials.googleClientId,
    GOOGLE_CLIENT_SECRET: credentials.googleClientSecret,
    NEXT_PUBLIC_GOOGLE_CLIENT_ID: credentials.googleClientId,
    // Single-quoted so docker compose takes it literally (no `$` interpolation).
    POSTGRES_PASSWORD: credentials.dbPassword && `'${credentials.dbPassword}'`,
    R2_ACCESS_KEY_ID: credentials.r2AccessKeyId,
    R2_SECRET_ACCESS_KEY: credentials.r2SecretAccessKey,
  };
  for (const [dir, envFile] of Object.entries(targets)) {
    const example = path.join(options.targetDir, dir, ".env.example");
    if (!existsSync(example)) continue;
    let content = await readFile(example, "utf8");
    for (const [key, value] of Object.entries(values)) {
      // Also uncomments optional `# KEY=` placeholders.
      if (value)
        content = content.replace(new RegExp(`^(?:# )?${key}=.*$`, "m"), () => `${key}=${value}`);
    }
    if (credentials.dbPassword) {
      const password = encodeURIComponent(credentials.dbPassword);
      content = content.replace(
        /^(DATABASE_URL=\w+:\/\/[^:/@]+:)[^@]*@/m,
        (_, prefix: string) => `${prefix}${password}@`,
      );
    }
    await writeFile(path.join(options.targetDir, dir, envFile), content);
  }
}

/** Every file below `dir`. */
export async function walk(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { recursive: true, withFileTypes: true });
  return entries
    .filter((entry) => !entry.isDirectory())
    .map((entry) => path.join(entry.parentPath, entry.name));
}
