import { noHardcodedUiText } from "./no-hardcoded-ui-text.ts";
import { tester } from "./tester.ts";

tester.run("no-hardcoded-ui-text", noHardcodedUiText, {
  invalid: [
    { code: `const a = <p>No results</p>;`, errors: 1 },
    { code: `const a = <input placeholder="Search" />;`, errors: 1 },
    { code: `const a = <button aria-label={"Close dialog"} />;`, errors: 1 },
    { code: "const a = <p>{`${count} results`}</p>;", errors: 1 },
    { code: `toast.error("Could not save");`, errors: 1 },
    { code: `toast("Saved");`, errors: 1 },
  ],
  valid: [
    `const a = <p>{t("empty")}</p>;`,
    `const a = <input placeholder={t("search")} className="w-full px-2" />;`,
    `const a = <span>{count} / {total}</span>;`,
    `const a = <span>Google</span>;`,
    "const a = <button aria-label={`${width} px`} />;",
    `const a = <input placeholder="https://" />;`,
    `const a = <img alt="" src={src} />;`,
    `toast.error(t("saveFailed"));`,
    `const label = "internal";`,
    "const a = <p>{`${count}%`}</p>;",
  ],
});
