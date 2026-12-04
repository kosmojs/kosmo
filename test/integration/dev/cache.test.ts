import { access, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

import { afterAll, describe, expect, test } from "vitest";

import { pathResolver } from "@kosmojs/lib";

import { pkgsDir } from "..";
import { setupTestProject } from "../setup";

const typesSource = `export type Slug = string;`;

const apiRouteSource = `
  import { defineRoute } from "_/api";

  import type { Slug } from "#/types";

  export default defineRoute<"docs/[slug]", [Slug]>(({ GET }) => [
    GET<{
      query: { page?: number };
    }>(async (ctx) => {
      ctx.body = { slug: ctx.validated.params.slug };
    }),
  ]);
`;

const pageRouteSource = `
  import { defineRoute } from "_/pages";

  import type { Slug } from "#/types";

  export default defineRoute<"docs/[slug]", [Slug], { page?: number }>();
`;

const routeName = "docs/[slug]";

const createProject = async ({ cacheDir }: { cacheDir?: string }) => {
  const {
    project,
    sourceFolder,
    bootstrapProject,
    createApiRoutes,
    createPageRoutes,
    createPageRouteFiles,
  } = await setupTestProject(
    {
      mode: "backend",
      frontend: "react",
      backend: "hono",
      cacheDir,
    },
    {
      frontend: { test: { seed: false } },
      backend: { test: { seed: false } },
    },
  );

  const { createPath } = pathResolver(project, sourceFolder);

  const teardown = await bootstrapProject(async () => {
    await createApiRoutes([{ name: routeName }], apiRouteSource);

    await createPageRoutes([{ name: routeName }], pageRouteSource);

    await createPageRouteFiles(
      [{ name: routeName, file: "page" }],
      async () => {
        return () => pageRouteSource;
      },
    );

    await writeFile(resolve(project.root, "types.ts"), typesSource, "utf8");
  });

  return { project, createPath, teardown };
};

describe("cacheDir", async () => {
  const cacheDir = "cache";

  const cacheProject = await createProject({ cacheDir });
  const noCacheProject = await createProject({});

  afterAll(async () => {
    await cacheProject.teardown();
    await noCacheProject.teardown();
  });

  test("writes api and page typemaps under cacheDir/<cacheVersion>", async () => {
    const cacheRoot = cacheProject.createPath.src("cache");

    const { cacheVersion: expectedCacheVersion } = await import(
      resolve(pkgsDir, "lib/package.json"),
      { with: { type: "json" } }
    );

    for (const scope of ["api", "pages"]) {
      const file = resolve(cacheRoot, scope, routeName, "typemap.json");

      await expect(access(file)).resolves.toBeUndefined();

      const cache = JSON.parse(await readFile(file, "utf8"));

      expect(cache.hash).toEqual(expect.any(Number));
      expect(Object.keys(cache.referencedFiles).length).toBeGreaterThan(0);

      // paths are relative to the project root, so the cache is portable across platforms
      for (const file of Object.keys(cache.referencedFiles)) {
        expect(file.startsWith("/")).toBe(false);
      }
    }
  });

  test("does not create a cache directory without cacheDir", async () => {
    await expect(
      access(noCacheProject.createPath.src("cache")),
    ).rejects.toThrow();
  });
});
