import { copyFileSync, rmSync, symlinkSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";

/**
 * The umbrella `kosmojs` package carries the repository README.
 * Root README.md is the only source.
 *
 * The working tree keeps a symlink so the copy cannot drift:
 * `prepack` replaces it with a regular file for the tarball,
 * and `postpack` restores the symlink afterwards.
 * */
const root = resolve(import.meta.dirname, "../..");

const source = resolve(root, "README.md");
const target = resolve(root, "packages/kosmojs/README.md");

rmSync(target, { force: true });

if (process.argv.includes("restore")) {
  symlinkSync(relative(dirname(target), source), target, "file");
} else {
  copyFileSync(source, target);
}
