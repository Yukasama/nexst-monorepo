import { disableNeedsReason } from "./disable-needs-reason.ts";
import { envViaConfig } from "./env-via-config.ts";
import { fetchNeedsSignal } from "./fetch-needs-signal.ts";
import { mutationNeedsErrorHandling } from "./mutation-needs-error-handling.ts";
import { noAwaitInLoop } from "./no-await-in-loop.ts";
import { noChangeNarration } from "./no-change-narration.ts";
import { noClickRing } from "./no-click-ring.ts";
import { noClientValueImport } from "./no-client-value-import.ts";
import { noHardcodedUiText } from "./no-hardcoded-ui-text.ts";
import { noImplicitLocale } from "./no-implicit-locale.ts";
import { noManualMemo } from "./no-manual-memo.ts";
import { noSequentialAwait } from "./no-sequential-await.ts";
import { noTypeOverrideCast } from "./no-type-override-cast.ts";
import { noUiSeparator } from "./no-ui-separator.ts";
import { validatedInputField } from "./validated-input-field.ts";
import { weakTestAssertion } from "./weak-test-assertion.ts";

/** Project rules, registered in oxlint.ts as `local/*`. */
export default {
  meta: { name: "local" },
  rules: {
    "disable-needs-reason": disableNeedsReason,
    "env-via-config": envViaConfig,
    "fetch-needs-signal": fetchNeedsSignal,
    "mutation-needs-error-handling": mutationNeedsErrorHandling,
    "no-await-in-loop": noAwaitInLoop,
    "no-change-narration": noChangeNarration,
    "no-click-ring": noClickRing,
    "no-client-value-import": noClientValueImport,
    "no-hardcoded-ui-text": noHardcodedUiText,
    "no-implicit-locale": noImplicitLocale,
    "no-manual-memo": noManualMemo,
    "no-sequential-await": noSequentialAwait,
    "no-type-override-cast": noTypeOverrideCast,
    "no-ui-separator": noUiSeparator,
    "validated-input-field": validatedInputField,
    "weak-test-assertion": weakTestAssertion,
  },
};
