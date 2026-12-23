import { noSequentialAwait } from "./no-sequential-await.ts";
import { tester } from "./tester.ts";

const inAsync = (body: string) => `async function run(id: string) {\n${body}\n}`;

tester.run("no-sequential-await", noSequentialAwait, {
  invalid: [
    {
      code: inAsync("const user = await findUser(id);\nconst posts = await findPosts(id);"),
      errors: [{ messageId: "parallel" }],
    },
    {
      code: inAsync(
        "const a = await this.repo.getA(id);\nconst { b } = await this.repo.getB(id);\nconst c = await getC(a);",
      ),
      errors: [{ messageId: "parallel" }, { messageId: "parallel" }],
      name: "third one only needs the first",
    },
    {
      code: inAsync(
        "const [a, b] = await Promise.all([getA(), getB()]);\nconst c = await getC(id);",
      ),
      errors: [{ messageId: "parallel" }],
      name: "joins an existing Promise.all",
    },
    {
      code: inAsync("const owner = await creatorOf(id);\nconst b = await settingsOf(id);"),
      errors: [{ messageId: "parallel" }],
      name: "verbs match whole words only",
    },
  ],
  valid: [
    inAsync("const user = await findUser(id);\nconst posts = await findPosts(user.id);"),
    inAsync("const user = await findUser(id);\nconst load = await defer(() => findPosts(user));"),
    // Write first, read after: the order is the point.
    inAsync(
      "const created = await prisma.user.create({});\nconst count = await prisma.user.count();",
    ),
    inAsync("const access = await assertAccess(id);\nconst doc = await findDoc(id);"),
    inAsync("const a = await findA(id);\nconst b = await updateB(id);"),
    inAsync("const a = await tx.user.findMany();\nconst b = await tx.post.findMany();"),
    inAsync(
      "const a = await client.request(meQuery);\nconst b = await client.request(saveMutation);",
    ),
    inAsync(
      "const a = await Promise.all([mkdir(dir), stat(file)]);\nconst b = await readFile(file);",
    ),
    // Awaiting a promise that already runs (`await params`) starts nothing new.
    inAsync("const { slug } = await params;\nconst t = await getTranslations();"),
    // Only adjacent statements: something in between may decide whether the second runs.
    inAsync("const a = await findA(id);\nif (!a) return;\nconst b = await findB(id);"),
    inAsync("await sendMail(id);\nawait sendMail(id);"),
  ],
});
