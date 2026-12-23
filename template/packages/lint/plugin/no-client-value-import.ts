import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import type { NodeOf, Rule } from "./types.ts";

const EXTENSIONS = ["", ".ts", ".tsx", "/index.ts", "/index.tsx"];

/** Per file: whether it starts with 'use client', keyed by mtime so the editor stays fresh. */
const clientModules = new Map<string, { client: boolean; mtime: number }>();
const appRoots = new Map<string, string>();

/**
 * A server component that imports a constant from a `'use client'` module gets a
 * client reference (a function), not the value: `cookies().get(SIDEBAR_COOKIE)`
 * silently matches nothing. Components and hooks are fine; everything else
 * belongs in a module without the directive.
 */
export const noClientValueImport: Rule = {
  create(context) {
    let isClient = false;

    return {
      ImportDeclaration(node) {
        if (isClient || node.importKind === "type") return;
        const target = resolve(context.filename, node.source.value);
        if (!target || !isClientModule(target)) return;
        for (const specifier of node.specifiers) {
          const name = importedName(specifier);
          if (name === null || isComponentOrHook(name)) continue;
          context.report({
            data: { name: specifier.local.name },
            messageId: "value",
            node: specifier,
          });
        }
      },
      Program(node) {
        isClient = node.body.some(
          (statement) =>
            statement.type === "ExpressionStatement" && statement.directive === "use client",
        );
      },
    };
  },
  meta: {
    docs: { description: "No non-component values from 'use client' modules in server code." },
    messages: {
      value:
        "`{{name}}` comes from a 'use client' module, so server code gets a client reference instead of the value. Move it to a module without 'use client' and import it from there on both sides.",
    },
    type: "problem",
  },
};

/** The nearest directory with a package.json: where `@/` points to `src/`. */
function appRoot(file: string): string {
  const dir = path.dirname(file);
  const cached = appRoots.get(dir);
  if (cached) return cached;
  let root = dir;
  while (!existsSync(path.join(root, "package.json")) && path.dirname(root) !== root) {
    root = path.dirname(root);
  }
  appRoots.set(dir, root);
  return root;
}

/** The exported name a specifier reads, or null for type-only specifiers. */
function importedName(specifier: NodeOf<"ImportDeclaration">["specifiers"][number]): null | string {
  if (specifier.type === "ImportDefaultSpecifier") return "default";
  if (specifier.type === "ImportNamespaceSpecifier") return "*";
  if (specifier.importKind === "type") return null;
  const { imported } = specifier;
  return imported.type === "Identifier" ? imported.name : imported.value;
}

function isClientModule(file: string): boolean {
  const { mtimeMs } = statSync(file);
  const cached = clientModules.get(file);
  if (cached?.mtime === mtimeMs) return cached.client;
  const client = startsWithUseClient(readFileSync(file, "utf8"));
  clientModules.set(file, { client, mtime: mtimeMs });
  return client;
}

/** Default exports of client modules are components; `Button`, `useThing` too. */
function isComponentOrHook(name: string): boolean {
  return name === "default" || /^[A-Z](?=.*[a-z])/.test(name) || /^use[A-Z]/.test(name);
}

function resolve(from: string, specifier: string): null | string {
  let base: string;
  if (specifier.startsWith(".")) base = path.resolve(path.dirname(from), specifier);
  else if (specifier.startsWith("@/")) base = path.join(appRoot(from), "src", specifier.slice(2));
  else return null;
  for (const extension of EXTENSIONS) {
    const file = base + extension;
    if (existsSync(file) && statSync(file).isFile()) return file;
  }
  return null;
}

/** Whether the first statement after leading comments is the `'use client'` directive. */
function startsWithUseClient(source: string): boolean {
  let rest = source.trimStart();
  while (rest.startsWith("//") || rest.startsWith("/*")) {
    const end = rest.startsWith("//") ? rest.indexOf("\n") : rest.indexOf("*/") + 2;
    if (end < 2) return false;
    rest = rest.slice(end).trimStart();
  }
  return rest.startsWith('"use client"') || rest.startsWith("'use client'");
}
