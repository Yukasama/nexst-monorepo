import { fetchNeedsSignal } from "./fetch-needs-signal.ts";
import { tester } from "./tester.ts";

tester.run("fetch-needs-signal", fetchNeedsSignal, {
  invalid: [
    { code: `await fetch(url);`, errors: 1 },
    { code: `await fetch(url, { method: "POST" });`, errors: 1 },
    { code: `await globalThis.fetch(url);`, errors: 1 },
  ],
  valid: [
    `await fetch(url, { signal: AbortSignal.timeout(5000) });`,
    `await fetch(url, { headers, signal });`,
    `await fetch(url, init);`,
    `await fetch(url, { ...init, method: "POST" });`,
    `await client.fetch(url);`,
  ],
});
