import { readFile, stat } from "node:fs/promises";
import { gzipSync } from "node:zlib";

import { glob } from "tinyglobby";
import { afterAll, describe, expect, test } from "vitest";

import { pathResolver } from "@kosmojs/lib";

import { setupTestProject } from "../setup";

const BUDGET = { raw: 2500, gzip: 1000 };

/**
 * Measures the real client asset output of adding routes to one project.
 *
 * A baseline is measured first, then each route is added
 * and built before comparing against the previous step.
 * Route clients and page schemas are dynamic imports,
 * so each route must also appear as its own emitted chunk.
 * */
const API_ROUTE = "blog/[category]";
const PAGE_ROUTE = "blog/{category}";
const BASELINE_PAGE_ROUTE = "home";

const apiRouteSource = `
  import { defineRoute } from "_/api";

  export default defineRoute<"${API_ROUTE}", [
    VRefine<string, { minLength: 1, maxLength: 64 }>,
  ]>(({ GET }) => [
    GET<{
      query: {
        page?: VRefine<number, { minimum: 1, multipleOf: 1 }>;
        sort?: "newest" | "oldest";
        featured?: boolean;
      };
      response: [
        200,
        "json",
        {
          items: Array<{
            id: number;
            title: string;
            tags: Array<string>;
          }>;
          total: number;
        },
      ];
    }>(async () => {}),
  ]);
`;

const pageRouteSource = `
  import { defineRoute } from "_/pages";

  export default defineRoute<"${PAGE_ROUTE}", [
    number,
  ], {
    page?: number;
  }>();
`;

/**
 * A validation-enabled page exists before measurement, so the TypeBox runtime is already in the baseline.
 * Otherwise the first validated page route pays for the whole validator runtime, not just the route.
 * It also imports fetch clients, so adding the API route emits its own client chunk.
 * */
const baselinePageRouteSource = `
  import { defineRoute } from "_/pages";

  export default defineRoute<"${BASELINE_PAGE_ROUTE}", [], {
    page?: number;
  }>();
`;

const baselinePageComponentSource = `
  import fetchClients from "_/fetch";

  export default function Page() {
    return <div>{Object.keys(fetchClients).length}</div>;
  }
`;

const pageComponentSource = `
  export default function Page() {
    return <div>blog</div>;
  }
`;

type Size = {
  raw: number;
  gzip: number;
};

type Assets = Size & {
  files: Array<string>;
};

const measureAssets = async (assetsDir: string): Promise<Assets> => {
  const files = await glob("**/*", {
    cwd: assetsDir,
    absolute: true,
    dot: true,
  });

  let raw = 0;
  let gzip = 0;
  const emitted: Array<string> = [];

  for (const file of files) {
    const info = await stat(file);
    if (!info.isFile()) {
      continue;
    }
    raw += info.size;
    gzip += gzipSync(await readFile(file)).length;
    emitted.push(file);
  }

  return { raw, gzip, files: emitted };
};

const delta = (one: Size, base: Size): Size => {
  return {
    raw: one.raw - base.raw,
    gzip: one.gzip - base.gzip,
  };
};

const addedFiles = (one: Assets, base: Assets): Array<string> => {
  return one.files.filter((file) => !base.files.includes(file));
};

const expectWithin = (label: string, size: Size, budget: Size) => {
  expect
    .soft(size.raw, `${label} adds ${size.raw}b raw, budget ${budget.raw}b`)
    .toBeLessThanOrEqual(budget.raw);

  expect
    .soft(
      size.gzip,
      `${label} adds ${size.gzip}b gzipped, budget ${budget.gzip}b`,
    )
    .toBeLessThanOrEqual(budget.gzip);
};

describe("measure assets size", async () => {
  const project = await setupTestProject({
    frontend: "react",
    backend: "hono",
  });

  const { createPath } = pathResolver(project.project, project.sourceFolder);
  const assetsDir = createPath.distDir("client", "assets");

  const teardown = await project.bootstrapProject(async () => {
    await project.createPageRoutes(
      [{ name: BASELINE_PAGE_ROUTE }],
      baselinePageRouteSource,
    );
    await project.createPageRouteFiles(
      [{ name: BASELINE_PAGE_ROUTE, file: "page" }],
      async () => {
        return () => baselinePageComponentSource;
      },
    );
  });

  afterAll(async () => {
    await teardown();
  });

  test("each route stays within the asset budget and emits its own chunk", async () => {
    const baseline = await measureAssets(assetsDir);

    await project.createApiRoutes([{ name: API_ROUTE }], apiRouteSource);
    await project.buildProject([project.sourceFolder]);

    const withApi = await measureAssets(assetsDir);

    expectWithin(
      `API client/assets (${baseline.raw}b -> ${withApi.raw}b)`,
      delta(withApi, baseline),
      BUDGET,
    );

    expect(
      addedFiles(withApi, baseline).some((file) => {
        return /api_.*blog/.test(file);
      }),
      "the API route is emitted as its own dynamic client asset",
    ).toBe(true);

    await project.createPageRoutes([{ name: PAGE_ROUTE }], pageRouteSource);

    await project.createPageRouteFiles(
      [{ name: PAGE_ROUTE, file: "page" }],
      async () => {
        return () => pageComponentSource;
      },
    );

    await project.buildProject([project.sourceFolder]);

    const withPage = await measureAssets(assetsDir);

    expectWithin(
      `page client/assets (${withApi.raw}b -> ${withPage.raw}b)`,
      delta(withPage, withApi),
      BUDGET,
    );

    expect(
      addedFiles(withPage, withApi).some((file) => {
        return /pages_.*blog/.test(file);
      }),
      "the page schema is emitted as its own dynamic client asset",
    ).toBe(true);
  });
});
