/**
 * Reports GraphQL fields an app selects but never reads.
 *
 * graphql-codegen turns every operation into a result type in
 * `src/generated/gql/graphql.ts`, one property per selected field. This asks
 * the TypeScript checker which of those properties the app's own code reads
 * (property access, destructuring, `x["field"]`); whatever nobody reads was
 * fetched for nothing. Tests and stories don't count as readers.
 *
 * A result object handed to a component typed by its own props or a schema DTO
 * is read through that type, which TypeScript only matches by shape. So a field
 * also counts as read when a property of its name is read on any type that
 * isn't generated for an operation. That misses some unused `id`s and `name`s,
 * but never calls a field unused that is read.
 *
 * Results also flow into other operations' types: `user={post.author}` where the
 * prop is typed by `UserQuery`, a mutation result written into a query's
 * cache. Wherever TypeScript checks a value against such a type (argument, prop,
 * return, typed variable, object member), reading the target field reads the
 * source field too. Callbacks passed into a differently typed slot aren't followed.
 *
 * Usage: node graphql-unused-fields.ts <app dir>   (exits 1 on findings)
 */
import { existsSync, globSync, readFileSync } from "node:fs";
import path from "node:path";
import { SyntaxKind } from "typescript/unstable/ast";
import type { Expression, Node } from "typescript/unstable/ast";
import {
  isArrowFunction,
  isBindingElement,
  isBlock,
  isCallExpression,
  isElementAccessExpression,
  isIdentifier,
  isJsxAttribute,
  isJsxExpression,
  isNewExpression,
  isPropertyAccessExpression,
  isPropertyAssignment,
  isReturnStatement,
  isShorthandPropertyAssignment,
  isStringLiteral,
  isVariableDeclaration,
} from "typescript/unstable/ast/is";
import { API, TypeFlags } from "typescript/unstable/sync";
import type { Symbol as TsSymbol, Type } from "typescript/unstable/sync";

/** A selected field: its property in the generated types and what is selected below it. */
export type Field = { children: Field[]; index: number; name: string };

/** A result field whose value TypeScript checks against another one: `from` is read wherever `to` is. */
export type Flow = { from: number; to: number };

/** A `graphql(…)` call in the app's sources. */
type Document = { names: string[]; place: string; source: string };

type Operation = { fields: Field[]; kind: string; name: string };
type Project = NonNullable<ReturnType<ReturnType<API["updateSnapshot"]>["getProject"]>>;

const KINDS = ["Query", "Mutation", "Subscription", "Fragment"];
const NOT_READ_BY_APP = /\.(?:test|spec|stories)\.tsx?$|\/(?:tests|\.storybook|generated)\//;

if (import.meta.main) {
  process.exitCode = report(path.resolve(process.argv[2] ?? ".")) ? 1 : 0;
}

/** What following values from one type into another needs and collects. */
type Linking = {
  checker: Project["checker"];
  flows: Flow[];
  generatedPath: string;
  linked: Set<string>;
};

/** Adds every field whose value reaches a read field, through any number of flows. */
export function readThroughFlows(read: Set<number>, flows: readonly Flow[]): void {
  let grew = true;
  while (grew) {
    grew = false;
    for (const { from, to } of flows) {
      if (read.has(to) && !read.has(from)) {
        read.add(from);
        grew = true;
      }
    }
  }
}

/** Prints the unread fields of the app in `appDir`; whether anything has to be fixed. */
export function report(appDir: string): boolean {
  const documents = documentsIn(appDir);
  if (documents.length === 0) return false;

  // The generated types aren't in git: they can be missing or belong to another branch.
  const generatedDir = path.join(appDir, "src/generated/gql");
  const outdated = outdatedDocuments(documents, path.join(generatedDir, "gql.ts"));
  if (outdated.length > 0) {
    console.error("No types for these GraphQL documents, run `pnpm run codegen` first:\n");
    console.error(outdated.map(({ place }) => place).join("\n"));
    return true;
  }

  const generatedFile = path.join(generatedDir, "graphql.ts");
  const tsconfig = path.join(appDir, "tsconfig.json");
  const api = new API({ cwd: appDir });
  try {
    const project = api.updateSnapshot({ openProjects: [tsconfig] }).getProject(tsconfig);
    if (!project) throw new Error(`No TypeScript project at ${tsconfig}`);
    const generated = project.program.getSourceFile(generatedFile);
    if (!generated) throw new Error(`No generated GraphQL types at ${generatedFile}`);

    const operations = operationsIn(generated);
    const { read, readElsewhere } = collectReads(project, appDir, generated.path, operations);
    readThroughFlows(read, collectFlows(project, appDir, generated.path));
    const places = new Map(
      documents.flatMap(({ names, place }) => names.map((name) => [name, place] as const)),
    );
    const findings = operations.flatMap(({ fields, kind, name }) => {
      const place = places.get(name);
      // Generated for a document that is gone.
      if (!place) return [];
      // A mutation or subscription runs for its effect: its root may go unread.
      const roots = new Set(kind === "Query" || kind === "Fragment" ? [] : fields.map(indexOf));
      const isRead = (field: Field) =>
        roots.has(field.index) || read.has(field.index) || readElsewhere.has(field.name);
      const unread = fields.flatMap((field) => unreadPaths(field, isRead));
      if (unread.length === 0) return [];
      return [`${place}  ${kind.toLowerCase()} ${name}`].concat(
        unread.map((field) => `    ${field}`),
      );
    });

    if (findings.length > 0) {
      console.error(
        "Selected but never read (drop them from the document, then pnpm run codegen):\n",
      );
      console.error(findings.join("\n"));
    }
    return findings.length > 0;
  } finally {
    api.close();
  }
}

/**
 * The paths nobody reads, as short as possible: a whole object nobody reads is
 * one finding, not one per field. An object that is read but none of its fields
 * keeps `id` (or its first field), since a selection can't be empty.
 */
export function unreadPaths(
  field: Field,
  isRead: (field: Field) => boolean,
  trail: readonly string[] = [],
): string[] {
  const here = [...trail, field.name];
  const fieldPath = here.join(".");
  if (field.children.length === 0) return isRead(field) ? [] : [fieldPath];
  const perChild = field.children.map((child) => unreadPaths(child, isRead, here));
  const allUnread = field.children.every((child, index) => {
    const paths = perChild[index] ?? [];
    return paths.length === 1 && paths[0] === `${fieldPath}.${child.name}`;
  });
  if (!allUnread) return perChild.flat();
  if (!isRead(field)) return [fieldPath];
  const kept = field.children.find((child) => child.name === "id") ?? field.children[0];
  return perChild.flat().filter((unread) => unread !== `${fieldPath}.${kept?.name}`);
}

function allIndexes(field: Field): number[] {
  return [field.index, ...field.children.flatMap(allIndexes)];
}

/** The app's own source files, without tests, stories and generated code. */
function appFiles(program: Project["program"], appDir: string): string[] {
  return program
    .getSourceFileNames()
    .filter((name) => name.startsWith(appDir) && !name.includes("/node_modules/"))
    .filter((name) => !NOT_READ_BY_APP.test(name));
}

/** The value a node hands to a typed slot: a prop, a return, a typed initializer, an object member. */
function checkedValue(node: Node): Expression | undefined {
  if (isJsxAttribute(node)) {
    return node.initializer && isJsxExpression(node.initializer)
      ? node.initializer.expression
      : undefined;
  }
  if (isReturnStatement(node)) return node.expression;
  if (isArrowFunction(node)) return isBlock(node.body) ? undefined : node.body;
  if (isVariableDeclaration(node)) return node.type ? node.initializer : undefined;
  if (isPropertyAssignment(node)) return node.initializer;
  if (isShorthandPropertyAssignment(node) && isIdentifier(node.name)) return node.name;
  return undefined;
}

/** Expressions TypeScript checks against a type from elsewhere: arguments, props, returns, typed initializers, object members. */
function checkedValues(file: Node): Expression[] {
  const values: Expression[] = [];
  const visit = (node: Node): undefined => {
    if (isCallExpression(node) || isNewExpression(node)) values.push(...(node.arguments ?? []));
    const value = checkedValue(node);
    if (value) values.push(value);
    node.forEachChild(visit);
    return undefined;
  };
  file.forEachChild(visit);
  return values;
}

/**
 * Pairs each result field with the field of another operation its value is
 * checked against, wherever an operation's result reaches a typed slot.
 */
function collectFlows(
  { checker, program }: Project,
  appDir: string,
  generatedPath: string,
): Flow[] {
  const linking: Linking = { checker, flows: [], generatedPath, linked: new Set() };
  const holding = new Map<number, boolean>();
  for (const fileName of appFiles(program, appDir)) {
    const file = program.getSourceFile(fileName);
    const values = file ? checkedValues(file) : [];
    const types = values.length > 0 ? checker.getTypeAtLocation(values) : [];
    for (const [index, value] of values.entries()) {
      const type = types[index];
      const target =
        type && holdsResult(linking, type, holding) && checker.getContextualType(value);
      if (type && target) link(linking, type, target);
    }
  }
  return linking.flows;
}

/** Which result fields the app reads, and which property names it reads on other types. */
function collectReads(
  project: Project,
  appDir: string,
  generatedPath: string,
  operations: readonly Operation[],
) {
  const resultFields = new Set(operations.flatMap(({ fields }) => fields.flatMap(allIndexes)));
  const read = new Set<number>();
  const readElsewhere = new Set<string>();
  for (const symbol of readSymbols(project, appDir)) {
    const ofResult = symbol.declarations.filter(
      ({ index, path: declaredIn }) => declaredIn === generatedPath && resultFields.has(index),
    );
    for (const { index } of ofResult) read.add(index);
    if (ofResult.length < symbol.declarations.length) readElsewhere.add(symbol.name);
  }
  return { read, readElsewhere };
}

/** The named operations and fragments in the app's sources, placed as `src/…/queries.ts:12`. */
function documentsIn(appDir: string): Document[] {
  return globSync("src/**/*.{ts,tsx}", { cwd: appDir })
    .filter((file) => !NOT_READ_BY_APP.test(file))
    .flatMap((file) => {
      const text = readFileSync(path.join(appDir, file), "utf8");
      return [...text.matchAll(/\bgraphql\([^`)]*`([^`]*)`/g)].map(({ 1: source = "", index }) => ({
        names: [...source.matchAll(/\b(?:query|mutation|subscription|fragment)\s+(\w+)/g)].map(
          ([, name = ""]) => name,
        ),
        place: `${file}:${text.slice(0, index).split("\n").length}`,
        source,
      }));
    })
    .filter(({ names }) => names.length > 0);
}

/** The element type of an array or readonly array. */
function elementOf(checker: Project["checker"], type: Type): Type | undefined {
  return isObject(type) && type.isTypeReference() && checker.isArrayType(type)
    ? checker.getTypeArguments(type)[0]
    : undefined;
}

/** The fields selected directly below `node`, each with its own selection. */
function fieldsBelow(node: Node): Field[] {
  const fields: Field[] = [];
  node.forEachChild((child) => {
    if (child.kind !== SyntaxKind.PropertySignature) {
      fields.push(...fieldsBelow(child));
      return undefined;
    }
    const name = nameOf(child);
    // `__typename` comes with every object, ` $fragmentRefs` are fragment spreads.
    if (name !== "__typename" && !name.startsWith(" $")) {
      fields.push({ children: fieldsBelow(child), index: indexOf(child), name });
    }
    return undefined;
  });
  return fields;
}

/** Whether a value of this type is, or holds in a union or array, an operation's result object. */
function holdsResult(linking: Linking, type: Type, known: Map<number, boolean>): boolean {
  const cached = known.get(type.id);
  if (cached !== undefined) return cached;
  known.set(type.id, false);
  const element = elementOf(linking.checker, type);
  const holds = type.isUnionType()
    ? membersOf(type).some((member) => holdsResult(linking, member, known))
    : element
      ? holdsResult(linking, element, known)
      : isResult(linking, type);
  known.set(type.id, holds);
  return holds;
}

function indexIn({ generatedPath }: Linking, symbol: TsSymbol): number | undefined {
  return symbol.declarations.find(({ path: declaredIn }) => declaredIn === generatedPath)?.index;
}

/** Position of a node in its file, the same number a symbol's declaration handle carries. */
function indexOf(node: Field | Node): number {
  // The handle's index isn't in the AST typings.
  return (node as (Field | Node) & { index: number }).index;
}

function isObject(type: Type): boolean {
  return (type.flags & TypeFlags.Object) !== 0;
}

/** Whether codegen wrote this object type for an operation. */
function isResult({ generatedPath }: Linking, type: Type): boolean {
  if (!isObject(type)) return false;
  const declarations = type.getSymbol()?.declarations ?? [];
  return declarations.some(({ path: declaredIn }) => declaredIn === generatedPath);
}

/** Follows a value of `source` into `target`: through unions and arrays, then property by property. */
function link(linking: Linking, source: Type, target: Type): void {
  // `NoInfer<T>` in library signatures (TanStack's `setQueryData`) stands for T.
  if (target.isSubstitutionType()) {
    link(linking, source, target.getBaseType());
    return;
  }
  const key = `${source.id}>${target.id}`;
  if (source.id === target.id || linking.linked.has(key)) return;
  linking.linked.add(key);
  if (source.isUnionType() || target.isUnionType()) {
    linkMembers(linking, source, target);
    return;
  }
  const [from, to] = [elementOf(linking.checker, source), elementOf(linking.checker, target)];
  if (from && to) link(linking, from, to);
  else if (isObject(target) && isResult(linking, source)) linkProperties(linking, source, target);
}

function linkMembers(linking: Linking, source: Type, target: Type): void {
  const sources = source.isUnionType() ? membersOf(source) : [source];
  const targets = target.isUnionType() ? membersOf(target) : [target];
  for (const from of sources) for (const to of targets) link(linking, from, to);
}

/** Pairs the properties of a result object with the same-named ones of the type it flows into. */
function linkProperties(linking: Linking, source: Type, target: Type): void {
  const { checker, flows } = linking;
  const targets = new Map(checker.getPropertiesOfType(target).map((match) => [match.name, match]));
  for (const property of checker.getPropertiesOfType(source)) {
    const match = targets.get(property.name);
    if (!match) continue;
    const [from, to] = [indexIn(linking, property), indexIn(linking, match)];
    if (from !== undefined && to !== undefined) flows.push({ from, to });
    const [fromType, toType] = checker.getTypeOfSymbol([property, match]);
    if (fromType && toType) link(linking, fromType, toType);
  }
}

/**
 * A union's members. typescript-go 7.0 panics on unions holding a tuple
 * instance (`TypeReference, not *TupleType`) and sends the panic back as an
 * error; such unions never hold a result object here.
 */
function membersOf(union: Type & { getTypes(): readonly Type[] }): readonly Type[] {
  try {
    return union.getTypes();
  } catch {
    return [];
  }
}

function nameOf(node: Node): string {
  const { name } = node as Node & { name?: Node };
  return name && (isIdentifier(name) || isStringLiteral(name)) ? name.text : "";
}

/** The result types codegen wrote: `GetUserQuery`, `SaveNoteMutation`, … */
function operationsIn(generated: Node): Operation[] {
  const operations: Operation[] = [];
  generated.forEachChild((node) => {
    const typeName = node.kind === SyntaxKind.TypeAliasDeclaration ? nameOf(node) : "";
    const kind = KINDS.find((suffix) => typeName.endsWith(suffix));
    if (kind) {
      operations.push({ fields: fieldsBelow(node), kind, name: typeName.slice(0, -kind.length) });
    }
    return undefined;
  });
  return operations;
}

/** The documents codegen hasn't seen: its `gql.ts` lists the source of each one it has. */
function outdatedDocuments(documents: readonly Document[], gqlFile: string): Document[] {
  const generated = existsSync(gqlFile) ? readFileSync(gqlFile, "utf8") : "";
  return documents.filter(({ source }) => !generated.includes(JSON.stringify(source)));
}

/** The names the file reads properties by: `a.name`, `{ name } = a`, `a["name"]`. */
function readNames(file: Node): Node[] {
  const names: Node[] = [];
  const visit = (node: Node): undefined => {
    if (isPropertyAccessExpression(node)) {
      names.push(node.name);
    } else if (isBindingElement(node)) {
      const key = node.propertyName ?? node.name;
      if (key && isIdentifier(key)) names.push(key);
    } else if (isElementAccessExpression(node) && isStringLiteral(node.argumentExpression)) {
      names.push(node.argumentExpression);
    }
    node.forEachChild(visit);
    return undefined;
  };
  file.forEachChild(visit);
  return names;
}

/** Every symbol the app's own files read a property through. */
function readSymbols({ checker, program }: Project, appDir: string) {
  return appFiles(program, appDir)
    .flatMap((fileName) => {
      const file = program.getSourceFile(fileName);
      const names = file ? readNames(file) : [];
      return names.length > 0 ? checker.getSymbolAtLocation(names) : [];
    })
    .filter((symbol) => symbol !== undefined);
}
