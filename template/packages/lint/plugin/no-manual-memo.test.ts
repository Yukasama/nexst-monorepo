import { noManualMemo } from "./no-manual-memo.ts";
import { tester } from "./tester.ts";

tester.run("no-manual-memo", noManualMemo, {
  invalid: [
    { code: `import { useMemo } from "react"; const a = useMemo(() => 1, []);`, errors: 1 },
    { code: `import { useCallback as cb } from "react"; const f = cb(() => {}, []);`, errors: 1 },
    {
      code: `import { memo } from "react"; export const Row = memo(function Row() { return null; });`,
      errors: 1,
    },
    { code: `import React from "react"; const a = React.useMemo(() => 1, []);`, errors: 1 },
    { code: `import * as R from "react"; const f = R.useCallback(() => {}, []);`, errors: 1 },
  ],
  valid: [
    `import { memo } from "react"; export const Row = memo(View, (a, b) => a.id === b.id);`,
    `import { useMemo } from "./local"; const a = useMemo(() => 1, []);`,
    `import { memo } from "lodash-es"; const m = memo(fn);`,
    `const a = useMemo(() => 1, []);`,
  ],
});
