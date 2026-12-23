import { noClickRing } from "./no-click-ring.ts";
import { tester } from "./tester.ts";

tester.run("no-click-ring", noClickRing, {
  invalid: [
    { code: `const a = <button className="rounded focus:ring-2" />;`, errors: 1 },
    {
      code: `const a = <Tab className={cn("px-2", active && "md:focus:ring-ring/40")} />;`,
      errors: 1,
    },
    { code: "const a = `card ${x} focus:ring`;", errors: 1 },
    { code: `const BASE = "border focus:ring-primary";`, errors: 1, name: "class constants" },
  ],
  valid: [
    `const a = <button className="focus-visible:ring-2 focus-visible:ring-ring" />;`,
    `const a = <button className="focus:ring-0 focus:outline-none ring-primary" />;`,
    `const a = <div className="focus-within:ring-2" />;`,
    `const a = "focus:string";`,
  ],
});
