import { tester } from "./tester.ts";
import { weakTestAssertion } from "./weak-test-assertion.ts";

const test = (body: string) => `it("works", async () => {\n${body}\n});`;

tester.run("weak-test-assertion", weakTestAssertion, {
  invalid: [
    { code: test("expect(service.find()).toBeDefined();"), errors: [{ messageId: "weak" }] },
    { code: test("expect(result).toBeTruthy(); expect(save).toHaveBeenCalled();"), errors: 1 },
    { code: test("await expect(load()).resolves.not.toBeNull();"), errors: 1 },
    { code: test("expect(true).toBe(true);"), errors: 1 },
    {
      code: `vi.mock("./user.service.ts");`,
      errors: [{ messageId: "mockSubject" }],
      filename: "/src/user/user.service.spec.ts",
    },
  ],
  valid: [
    test("expect(service.find()).toEqual({ id: 1 });"),
    test("expect(result).toBeDefined(); expect(result.id).toBe(1);"),
    test("expect(save).toHaveBeenCalledWith({ id: 1 });"),
    test("expect(save).not.toHaveBeenCalled();"),
    test("expect(() => validateUser(user)).not.toThrow();"),
    test("await assertAccess(id);"),
    { code: `vi.mock("./user.repository.ts");`, filename: "/src/user/user.service.spec.ts" },
  ],
});
