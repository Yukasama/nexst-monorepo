/**
 * prepack: copies ../template into the package (npm only ships files inside the
 * package dir) and renames .gitignore → _gitignore, which npm would drop.
 */
import { cp, rename, rm } from "node:fs/promises";
import path from "node:path";
import { isTemplateFile, walk } from "../src/generate.ts";

const source = path.resolve(import.meta.dirname, "../../template");
const target = path.resolve(import.meta.dirname, "../template");

await rm(target, { force: true, recursive: true });
await cp(source, target, {
  filter: isTemplateFile,
  recursive: true,
});

for (const file of await walk(target)) {
  if (path.basename(file) === ".gitignore") {
    await rename(file, path.join(path.dirname(file), "_gitignore"));
  }
}
console.log(`Packed template into ${target}`);
