import { noAwaitInLoop } from "./no-await-in-loop.ts";
import { tester } from "./tester.ts";

const inAsync = (body: string) => `async function run(ids: string[]) {\n${body}\n}`;

tester.run("no-await-in-loop", noAwaitInLoop, {
  invalid: [
    { code: inAsync("for (const id of ids) { users.push(await findUser(id)); }"), errors: 1 },
    { code: inAsync("let i = 0; while (i < 3) { await this.repo.load(i); i++; }"), errors: 1 },
    { code: inAsync("for (const f of files) { sizes.push((await fs.stat(f)).size); }"), errors: 1 },
  ],
  valid: [
    inAsync("for (const id of ids) { await prisma.user.update({ where: { id } }); }"),
    inAsync("for (const id of ids) { await tx.user.findUnique({ where: { id } }); }"),
    inAsync("for (const batch of batches) { await Promise.all(batch.map(load)); }"),
    inAsync("for (const key of keys) { try { return await fetchWith(key); } catch {} }"),
    inAsync(
      "for (let attempt = 0; attempt < 3; attempt++) { try { await load(); break; } catch { await sleep(100); } }",
    ),
    inAsync("for (const id of ids) { return await findUser(id); }"),
    inAsync("for await (const chunk of stream) { await handle(chunk); }"),
    inAsync("for (const id of ids) { pending.push(load(id)); } await Promise.all(pending);"),
    inAsync("for (const id of ids) { list.push(async () => await findUser(id)); }"),
    inAsync("for (const id of ids) { await this.announce(id); }"),
    inAsync("for (const id of ids) { await this.redis.zrem(KEY, id); }"),
  ],
});
