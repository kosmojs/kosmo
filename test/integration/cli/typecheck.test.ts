import { mkdir, rm, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

import { afterAll, describe, test } from "vitest";

import { installDependencies, pkgsDir } from "..";
import { createBin, createTempDir, foldersMatrix, kosmoBin, run } from ".";

const tempDir = await createTempDir();

afterAll(async () => {
  await rm(tempDir, { recursive: true, force: true });
});

describe("typecheck the root and folders", async () => {
  const projectName = "app";
  const projectRoot = resolve(tempDir, projectName);

  await mkdir(tempDir, { recursive: true });

  test("typecheck the root", async ({ expect }) => {
    await run(createBin, ["--name", projectName, "--sidecar"], tempDir);

    {
      const {
        default: { dependencies, devDependencies, ...rest },
      } = await import(`${projectRoot}/package.json`, {
        with: { type: "json" },
      });

      await writeFile(
        `${projectRoot}/package.json`,
        JSON.stringify(
          {
            ...rest,
            dependencies: {
              ...dependencies,
              kosmojs: `${pkgsDir}/kosmojs`,
            },
            devDependencies: {
              ...devDependencies,
              "@kosmojs/dev": `${pkgsDir}/dev`,
              "@kosmojs/cli": `${pkgsDir}/cli`,
              "@kosmojs/vitest": `${pkgsDir}/vitest`,
            },
          },
          undefined,
          2,
        ),
        "utf8",
      );

      await installDependencies(projectRoot);
    }

    const { code, stderr } = await run(
      kosmoBin,
      ["typecheck", "."],
      projectRoot,
    );

    expect(code, stderr).toEqual(0);
  });

  for (const { name, frontend, backend, sidecar } of foldersMatrix) {
    if (![frontend, backend, sidecar].some(Boolean)) {
      continue;
    }

    test(`typecheck ${name}`, { timeout: 120_000 }, async ({ expect }) => {
      await run(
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

      await installDependencies(projectRoot);

      await run(kosmoBin, ["build", name], projectRoot);

      const { code, stderr } = await run(
        kosmoBin,
        ["typecheck", name],
        projectRoot,
      );

      expect(code, stderr).toEqual(0);
    });
  }
});
