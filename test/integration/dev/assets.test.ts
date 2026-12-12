import { readFile, stat } from "node:fs/promises";
import { gzipSync } from "node:zlib";

import { glob } from "tinyglobby";
import { afterAll, describe, expect, test } from "vitest";

import { pathResolver } from "@kosmojs/lib";

import { setupTestProject } from "../setup";

const BUDGET = { raw: 2500, gzip: 1000 };

/**
 * Measures the real client asset output of adding one route,
 * in two separate projects: one for the API route and one for the page route.
 * Each project is built before and after the route is added,
 * and the `client/assets/` totals are compared.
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
 * */
const baselinePageRouteSource = `
  import { defineRoute } from "_/pages";

  export default defineRoute<"${BASELINE_PAGE_ROUTE}", [], {
    page?: number;
  }>();
`;

// importing the client map makes the asset chunk part of the client build
const apiPageComponentSource = `
  import fetchClients from "_/fetch";

  const client = fetchClients["${API_ROUTE}"];

  export default function Page() {
    return <div>{typeof client.GET}</div>;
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

const measureAssets = async (assetsDir: string): Promise<Size> => {
  const files = await glob("**/*", {
    cwd: assetsDir,
    absolute: true,
    dot: true,
  });

  let raw = 0;
  let gzip = 0;

  for (const file of files) {
    const info = await stat(file);
    if (!info.isFile()) {
      continue;
    }
    raw += info.size;
    gzip += gzipSync(await readFile(file)).length;
  }

  return { raw, gzip };
};

const delta = (one: Size, base: Size): Size => {
  return {
    raw: one.raw - base.raw,
    gzip: one.gzip - base.gzip,
  };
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

const createApiProject = async () => {
  const project = await setupTestProject({
    frontend: "react",
    backend: "hono",
  });

  const { createPath } = pathResolver(project.project, project.sourceFolder);
  const assetsDir = createPath.distDir("client", "assets");

  // the page importing the client map exists before the API route,
  // so its own assets cancel out of the comparison
  const teardown = await project.bootstrapProject(async () => {
    await project.createPageRoutes([{ name: PAGE_ROUTE }], pageRouteSource);
    await project.createPageRouteFiles(
      [{ name: PAGE_ROUTE, file: "page" }],
      async () => {
        return () => apiPageComponentSource;
      },
    );
  });

  const withoutRoute = await measureAssets(assetsDir);

  await project.createApiRoutes([{ name: API_ROUTE }], apiRouteSource);
  await project.buildProject([project.sourceFolder]);

  return {
    teardown,
    withoutRoute,
    withRoute: await measureAssets(assetsDir),
  };
};

const createPageProject = async () => {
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
        return () => pageComponentSource;
      },
    );
  });

  const withoutRoute = await measureAssets(assetsDir);

  await project.createPageRoutes([{ name: PAGE_ROUTE }], pageRouteSource);

  await project.createPageRouteFiles(
    [{ name: PAGE_ROUTE, file: "page" }],
    async () => {
      return () => pageComponentSource;
    },
  );

  await project.buildProject([project.sourceFolder]);

  return {
    teardown,
    withoutRoute,
    withRoute: await measureAssets(assetsDir),
  };
};

describe("generated assets", async () => {
  const api = await createApiProject();
  const pages = await createPageProject();

  afterAll(async () => {
    await api.teardown();
    await pages.teardown();
  });

  test("adding the API route stays under the asset budget", () => {
    expectWithin(
      `API client/assets (${api.withoutRoute.raw}b -> ${api.withRoute.raw}b)`,
      delta(api.withRoute, api.withoutRoute),
      BUDGET,
    );
  });

  test("adding the page route stays under the asset budget", () => {
    expectWithin(
      `page client/assets (${pages.withoutRoute.raw}b -> ${pages.withRoute.raw}b)`,
      delta(pages.withRoute, pages.withoutRoute),
      BUDGET,
    );
  });
});
