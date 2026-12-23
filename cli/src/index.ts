#!/usr/bin/env node
import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { parseArgs, styleText } from "node:util";
import * as p from "@clack/prompts";
import { CREDENTIALS, type Credentials, validateCredential } from "./credentials.ts";
import { FEATURE_NAMES, FEATURES, type FeatureName } from "./features.ts";
import { generate, NAME_PATTERN } from "./generate.ts";

const HELP = `
Usage: create-nexst-monorepo [directory] [options]

Scaffolds a Next.js + NestJS monorepo (pnpm, turbo, oxlint, vitest, Playwright,
Prisma, Docker, kustomize, GitHub Actions).

Options:
  --auth / --no-auth       Better Auth: email + password, passkeys, Google (API and web)
  --r2 / --no-r2           Cloudflare R2 storage service
  --ui / --no-ui           Extra UI components (dialog, drawer, select, switch, tabs, …)
  --worker / --no-worker   BullMQ worker app + Redis
  --owner <name>           GitHub owner for ghcr.io images   (default: your-org)
  --domain <domain>        Production domain                  (default: example.com)
  --no-install             Skip pnpm install, formatting and prisma generate
  --no-git                 Skip git init and the initial commit
  -y, --yes                Accept defaults for everything not given as a flag
  -h, --help               Show this help

Credentials (asked for when missing; required with -y). Secrets only go into
the git-ignored .env files:
  --db-password <password>        Postgres password (local dev database)
  --google-client-id <id>         Google OAuth client ID       (with --auth)
  --google-client-secret <secret> Google OAuth client secret   (with --auth)
  --r2-account-id <id>            Cloudflare account ID        (with --r2)
  --r2-access-key-id <id>         R2 access key ID             (with --r2)
  --r2-secret-access-key <key>    R2 secret access key         (with --r2)
`;

const DEFAULT_DOMAIN = "example.com";
const DEFAULT_OWNER = "your-org";

const here = import.meta.dirname;

function resolveTemplateDir(): string {
  // Published package: <pkg>/dist/index.js + <pkg>/template. Repo checkout: cli/src|dist + ../template.
  const candidates = [path.resolve(here, "../template"), path.resolve(here, "../../template")];
  const found = candidates.find((dir) => existsSync(path.join(dir, "turbo.json")));
  if (!found) throw new Error("Template directory not found next to the CLI");
  return found;
}

const BANNER = [
  "                      _   ",
  " _ __   _____  _____| |_ ",
  "| '_ \\ / _ \\ \\/ / __| __|",
  "| | | |  __/>  <\\__ \\ |_ ",
  "|_| |_|\\___/_/\\_\\___/\\__|",
];
const BANNER_COLORS = ["cyan", "cyan", "blue", "blue", "magenta"] as const;

function printBanner(version: string): void {
  const lines = BANNER.map((line, index) => styleText(["bold", BANNER_COLORS[index]], line));
  console.log(`\n${lines.join("\n")}\n`);
  console.log(styleText("dim", `  Next.js + NestJS monorepo, v${version}\n`));
}

function readVersion(): string {
  const pkg = JSON.parse(readFileSync(path.resolve(here, "../package.json"), "utf8")) as {
    version: string;
  };
  return pkg.version;
}

type Command = [command: string, args: string[], cwd: string];

// Runs asynchronously (so the spinner keeps animating) and captures output for failures.
function run([command, args, cwd]: Command): Promise<{ ok: boolean; output: string }> {
  return new Promise((resolve) => {
    let output = "";
    const child = spawn(command, args, { cwd, stdio: ["ignore", "pipe", "pipe"] });
    child.stdout.on("data", (chunk: Buffer) => (output += chunk.toString()));
    child.stderr.on("data", (chunk: Buffer) => (output += chunk.toString()));
    child.on("error", (error) => resolve({ ok: false, output: error.message }));
    child.on("close", (code) => resolve({ ok: code === 0, output }));
  });
}

function elapsed(start: number): string {
  return styleText("dim", `(${((performance.now() - start) / 1000).toFixed(1)}s)`);
}

async function step(title: string, done: string, commands: Command[]): Promise<boolean> {
  const spinner = p.spinner();
  const start = performance.now();
  spinner.start(title);
  for (const command of commands) {
    const { ok, output } = await run(command);
    if (!ok) {
      spinner.error(`${title} failed: ${command[0]} ${command[1].join(" ")}`);
      const tail = output.trim().split("\n").slice(-20).join("\n");
      if (tail) p.log.message(styleText("dim", tail));
      return false;
    }
  }
  spinner.stop(`${done} ${elapsed(start)}`);
  return true;
}

const OPTIONS = {
  auth: { type: "boolean" },
  "db-password": { type: "string" },
  domain: { type: "string" },
  git: { default: true, type: "boolean" },
  "google-client-id": { type: "string" },
  "google-client-secret": { type: "string" },
  help: { short: "h", type: "boolean" },
  install: { default: true, type: "boolean" },
  owner: { type: "string" },
  r2: { type: "boolean" },
  "r2-access-key-id": { type: "string" },
  "r2-account-id": { type: "string" },
  "r2-secret-access-key": { type: "string" },
  ui: { type: "boolean" },
  worker: { type: "boolean" },
  yes: { short: "y", type: "boolean" },
} as const;

function parseCli() {
  return parseArgs({ allowNegative: true, allowPositionals: true, options: OPTIONS });
}

type Flags = ReturnType<typeof parseCli>["values"];

/** The answer to a prompt; ends the process when the user cancelled it. */
async function ask<T>(prompt: Promise<T>): Promise<Exclude<T, symbol>> {
  const answer = await prompt;
  if (p.isCancel(answer)) {
    p.cancel("Cancelled.");
    process.exit(1);
  }
  return answer as Exclude<T, symbol>;
}

function askName(): Promise<string> {
  return ask(
    p.text({
      message: "Project name",
      placeholder: "my-app",
      validate: (value) =>
        value && NAME_PATTERN.test(value) ? undefined : "Lowercase letters, digits and dashes",
    }),
  );
}

/** Features given as flags are settled; the rest is asked for, or on by default. */
async function resolveFeatures(
  flags: Flags,
  interactive: boolean,
): Promise<Record<FeatureName, boolean>> {
  const unanswered = FEATURE_NAMES.filter((feature) => flags[feature] === undefined);
  const picked =
    interactive && unanswered.length > 0
      ? await ask(
          p.multiselect({
            initialValues: unanswered,
            message: "Optional features (space to toggle)",
            options: unanswered.map((feature) => ({
              hint: FEATURES[feature].description,
              label: FEATURES[feature].label,
              value: feature,
            })),
            required: false,
          }),
        )
      : unanswered;
  return Object.fromEntries(
    FEATURE_NAMES.map((feature) => [feature, flags[feature] ?? picked.includes(feature)]),
  ) as Record<FeatureName, boolean>;
}

/** Validates the credentials given as flags and asks for the missing ones. */
async function resolveCredentials(
  flags: Flags,
  features: Record<FeatureName, boolean>,
  interactive: boolean,
): Promise<Credentials> {
  const needed = CREDENTIALS.filter((spec) => !("feature" in spec) || features[spec.feature]);
  const missing = needed.filter((spec) => flags[spec.flag] === undefined);
  if (missing.length > 0) {
    if (!interactive) {
      const names = missing.map((spec) => `--${spec.flag}`).join(", ");
      throw new Error(`Missing ${names} (pass them as flags or run without -y)`);
    }
    p.log.info("Secrets are only written to the git-ignored .env files.");
  }

  const credentials: Credentials = {};
  for (const spec of needed) {
    const flag = flags[spec.flag];
    if (flag === undefined) {
      const prompt = "masked" in spec ? p.password : p.text;
      credentials[spec.name] = await ask(
        prompt({ message: spec.label, validate: (input) => validateCredential(spec, input) }),
      );
      continue;
    }
    const error = validateCredential(spec, flag);
    if (error) throw new Error(`--${spec.flag}: ${error}`);
    credentials[spec.name] = flag;
  }
  return credentials;
}

async function install(targetDir: string): Promise<boolean> {
  const installed =
    (await step("Installing dependencies", "Installed dependencies", [
      // The template lockfile still lists the stripped features; CI=true would freeze it.
      ["pnpm", ["install", "--no-frozen-lockfile"], targetDir],
    ])) &&
    (await step("Generating Prisma client", "Generated Prisma client", [
      ["pnpm", ["exec", "prisma", "generate"], path.join(targetDir, "apps/api")],
    ])) &&
    (await step("Formatting", "Formatted", [["pnpm", ["run", "fmt"], targetDir]]));
  if (!installed)
    p.log.warn("Setup did not finish; run `pnpm install` and `pnpm run fmt` yourself.");
  return installed;
}

async function initGit(targetDir: string): Promise<void> {
  const ok = await step("Initializing git repository", "Initialized git repository", [
    ["git", ["init", "-q", "-b", "main"], targetDir],
    ["git", ["add", "-A"], targetDir],
    ["git", ["commit", "-q", "-m", "chore: scaffold with create-nexst-monorepo"], targetDir],
  ]);
  if (!ok) p.log.warn("Git setup skipped (git missing or no identity configured).");
}

function printSummary(
  relativeDir: string,
  features: Record<FeatureName, boolean>,
  installed: boolean,
): void {
  const featureLines = FEATURE_NAMES.map((feature) =>
    features[feature]
      ? `${styleText("green", "✔")} ${FEATURES[feature].label}`
      : styleText("dim", `✖ ${FEATURES[feature].label}`),
  );
  p.note(featureLines.join("\n"), "Features");

  const commands = [
    `cd ${relativeDir}`,
    ...(installed ? [] : ["pnpm install", "(cd apps/api && pnpm run db:generate)"]),
    "pnpm dev",
  ];
  p.note(commands.map((line) => styleText("cyan", line)).join("\n"), "Next steps");
  p.outro(`${styleText(["bold", "magenta"], "Happy building!")} 🚀`);
}

async function main(): Promise<void> {
  const { positionals, values: flags } = parseCli();
  if (flags.help) {
    console.log(HELP);
    return;
  }

  const interactive = !flags.yes && process.stdin.isTTY;
  printBanner(readVersion());
  p.intro(styleText(["bgCyan", "black"], " create-nexst-monorepo "));

  if (!positionals[0] && !interactive) {
    throw new Error("Pass a project directory, e.g. `create-nexst-monorepo my-app`");
  }
  const targetDir = path.resolve(positionals[0] || (await askName()));
  const name = path.basename(targetDir);
  if (!NAME_PATTERN.test(name)) {
    throw new Error(`"${name}" is not a valid name (lowercase letters, digits, dashes)`);
  }

  const features = await resolveFeatures(flags, interactive);
  let { domain, owner } = flags;
  if (interactive) {
    owner ||= await ask(
      p.text({
        initialValue: DEFAULT_OWNER,
        message: "GitHub owner (images go to ghcr.io/<owner>/)",
      }),
    );
    domain ||= await ask(p.text({ initialValue: DEFAULT_DOMAIN, message: "Production domain" }));
  }
  const credentials = await resolveCredentials(flags, features, interactive);

  const relativeDir = path.relative(process.cwd(), targetDir) || ".";
  const spinner = p.spinner();
  const start = performance.now();
  spinner.start(`Creating ${name}`);
  await generate({
    credentials,
    domain: domain || DEFAULT_DOMAIN,
    features,
    name,
    // Image names must be lowercase.
    owner: (owner || DEFAULT_OWNER).toLowerCase(),
    targetDir,
    templateDir: resolveTemplateDir(),
  });
  spinner.stop(`Created ${relativeDir} ${elapsed(start)}`);

  const installed = flags.install && (await install(targetDir));
  if (flags.git) await initGit(targetDir);
  printSummary(relativeDir, features, installed);
}

main().catch((error: unknown) => {
  p.log.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
