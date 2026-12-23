import { GraphQLError, Kind } from "graphql";
import type { SelectionSetNode, ValidationRule } from "graphql";

/**
 * Rejects operations that nest fields deeper than `maxDepth`; introspection fields do not count.
 *
 * Each fragment is measured once: following every spread again would let a tiny query
 * whose fragments spread each other keep the server busy for minutes.
 */
export function depthLimit(maxDepth: number): ValidationRule {
  return (context) => {
    const fragmentDepths = new Map<string, number>();

    function fragmentDepth(name: string): number {
      let depth = fragmentDepths.get(name);
      if (depth === undefined) {
        // Ends the recursion on a fragment cycle, which graphql-js itself reports.
        fragmentDepths.set(name, 0);
        depth = depthOf(context.getFragment(name)?.selectionSet);
        fragmentDepths.set(name, depth);
      }
      return depth;
    }

    function depthOf(selectionSet: SelectionSetNode | undefined): number {
      let deepest = 0;
      for (const node of selectionSet?.selections ?? []) {
        let depth = 0;
        if (node.kind === Kind.FRAGMENT_SPREAD) {
          depth = fragmentDepth(node.name.value);
        } else if (node.kind === Kind.INLINE_FRAGMENT) {
          depth = depthOf(node.selectionSet);
        } else if (node.selectionSet && !node.name.value.startsWith("__")) {
          depth = 1 + depthOf(node.selectionSet);
        }
        deepest = Math.max(deepest, depth);
      }
      return deepest;
    }

    return {
      OperationDefinition(node) {
        if (depthOf(node.selectionSet) > maxDepth) {
          context.reportError(
            new GraphQLError(
              `'${node.name?.value ?? ""}' exceeds maximum operation depth of ${maxDepth}`,
              { nodes: [node] },
            ),
          );
        }
      },
    };
  };
}
