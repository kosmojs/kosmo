import { mkdir, readFile, rm } from "node:fs/promises";
import { resolve } from "node:path";

import { format } from "oxfmt";
import { afterAll, describe, test } from "vitest";

import {
  DEFAULT_HOST,
  DEFAULT_PORT,
  DEFAULT_PREVIEW_HOST,
  DEFAULT_PREVIEW_PORT,
  defaults,
} from "@kosmojs/core";

import { createBin, createTempDir, foldersMatrix, kosmoBin, run } from ".";

const tempDir = await createTempDir();

afterAll(async () => {
  await rm(tempDir, { recursive: true, force: true });
});

describe("create the project and folders", async () => {
  const projectName = "app";
  const projectRoot = resolve(tempDir, projectName);

  await mkdir(tempDir, { recursive: true });

  test("create the project", async ({ expect }) => {
    await run(createBin, ["--name", projectName, "--sidecar"], tempDir);

    const { kosmo } = await import(resolve(projectRoot, "package.json"), {
      with: { type: "json" },
    }).then((e) => e.default);

    expect(kosmo).toEqual({
      devHost: `${DEFAULT_HOST}:${DEFAULT_PORT}`,
      previewHost: `${DEFAULT_PREVIEW_HOST}:${DEFAULT_PREVIEW_PORT}`,
      distDir: defaults.distDir,
    });
  });

  for (const { name, frontend, backend, sidecar } of foldersMatrix) {
    test(`create ${name} folder`, async ({ expect }) => {
      // the bin directly rather than the project's folder script:
      // the scaffolded project has no node_modules installed
      const { code, stderr } = await run(
        kosmoBin,
        [
          "folder",
          "--name",
          name,
          ...(frontend ? ["--frontend", frontend] : []),
          ...(backend ? ["--backend", backend] : []),
          ...(sidecar ? ["--sidecar"] : []),
        ],
        projectRoot,
      );

      if ([frontend, backend, sidecar].some(Boolean)) {
        expect(code, stderr).toEqual(0);
        const file = `src/${name}/kosmo.config.ts`;
        const fileContent = await readFile(resolve(projectRoot, file), "utf8");
        const f = await format(file, fileContent);
        await expect(f.code).toMatchFileSnapshot(`./@snapshots/${file}.txt`);
      } else {
        expect(code, stderr).toEqual(1);
        expect(stderr).toMatch(/at least one/i);
      }
    });
  }
});
