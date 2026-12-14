import { copyFileSync, rmSync, symlinkSync, globSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";

const root = resolve(import.meta.dirname, "../..");
const source = resolve(root, "README.md");

for (const pkgdir of globSync(resolve(root, "packages/*"))) {
  const target = resolve(pkgdir, "README.md");

  rmSync(target, { force: true });

  process.argv.includes("restore")
    ? symlinkSync(relative(dirname(target), source), target, "file")
    : copyFileSync(source, target);
}
