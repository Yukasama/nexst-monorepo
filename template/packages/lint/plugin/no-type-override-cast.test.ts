import { noTypeOverrideCast } from "./no-type-override-cast.ts";
import { tester } from "./tester.ts";

tester.run("no-type-override-cast", noTypeOverrideCast, {
  invalid: [
    { code: `const a = value as unknown as User;`, errors: [{ messageId: "double" }] },
    {
      code: "const q = graphql(`query { me { id } }`) as TypedDocumentNode<MeQuery, {}>;",
      errors: [{ messageId: "document" }],
    },
  ],
  valid: [`const a = value as User;`, `const a = value as unknown;`],
});
