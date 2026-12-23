import type { Rule } from "./types.ts";

/**
 * `x as unknown as T` tells the compiler to stop checking, and `graphql(…) as
 * TypedDocumentNode<…>` overrides what codegen derived from the schema. Both hide
 * the mismatch instead of fixing it: narrow the value, fix the type at its source,
 * or rerun `pnpm run codegen`.
 */
export const noTypeOverrideCast: Rule = {
  create(context) {
    return {
      TSAsExpression(node) {
        const { expression, typeAnnotation } = node;
        if (
          expression.type === "TSAsExpression" &&
          expression.typeAnnotation.type === "TSUnknownKeyword"
        ) {
          context.report({ messageId: "double", node });
        } else if (
          typeAnnotation.type === "TSTypeReference" &&
          typeAnnotation.typeName.type === "Identifier" &&
          typeAnnotation.typeName.name === "TypedDocumentNode"
        ) {
          context.report({ messageId: "document", node });
        }
      },
    };
  },
  meta: {
    docs: { description: "No casts that switch type checking off." },
    messages: {
      document:
        "This overrides the types codegen derived from the schema. Fix the document or run `pnpm run codegen` instead of casting.",
      double:
        "`as unknown as` switches type checking off. Narrow the value (a type guard, a parse) or fix the type where it comes from.",
    },
    type: "problem",
  },
};
