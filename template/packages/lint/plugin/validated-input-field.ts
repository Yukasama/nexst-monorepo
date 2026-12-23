import type { Node, NodeOf, Rule } from "./types.ts";

const INPUT_CLASSES = new Set(["ArgsType", "InputType"]);

/**
 * The global ValidationPipe runs with `whitelist: true`: an input field without a
 * class-validator decorator is stripped before the resolver sees it, silently.
 * `@Field()` alone doesn't count; free-form JSON needs `@Allow()` or `@IsOptional()`.
 * `@ValidateNested()` needs `@Type()`: implicit conversion turns each item into
 * an Array, so the nested class's validators never run.
 */
export const validatedInputField: Rule = {
  create(context) {
    const validators = new Set<string>();

    return {
      ClassDeclaration(node) {
        if (!node.decorators.some((decorator) => INPUT_CLASSES.has(decoratorName(decorator)))) {
          return;
        }
        for (const member of node.body.body) {
          if (member.type !== "PropertyDefinition") continue;
          const names = member.decorators.map(decoratorName);
          if (names.includes("ValidateNested") && !names.includes("Type")) {
            context.report({ messageId: "untypedNested", node: member.key });
          }
          if (!names.includes("Field") || names.some((name) => validators.has(name))) continue;
          context.report({ messageId: "unvalidated", node: member.key });
        }
      },
      ImportDeclaration(node) {
        if (node.source.value !== "class-validator") return;
        for (const specifier of node.specifiers) validators.add(specifier.local.name);
      },
    };
  },
  meta: {
    docs: { description: "Every GraphQL input field carries a class-validator decorator." },
    messages: {
      untypedNested:
        "`@ValidateNested()` without `@Type(() => Class)` validates nothing: the ValidationPipe turns each item into an Array, not the class. Add `@Type()` from class-transformer.",
      unvalidated:
        "The ValidationPipe (whitelist: true) strips input fields without a class-validator decorator, so this one always arrives as undefined. Add a validator (`@IsString()`, `@IsUUID()`, …), `@Allow()` for free-form JSON or `@IsOptional()` for a nullable field.",
    },
    type: "problem",
  },
};

function decoratorName({ expression }: NodeOf<"Decorator">): string {
  const target: Node = expression.type === "CallExpression" ? expression.callee : expression;
  return target.type === "Identifier" ? target.name : "";
}
