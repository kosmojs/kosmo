import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";

import { describe, expect, test } from "vitest";
import { createVitest, type TestRunResult } from "vitest/node";

import { createSourceFolder } from "@kosmojs/cli";
import { pathResolver } from "@kosmojs/lib";

import { setupTestProject } from "../setup";

const ROUTE = "env";

const API_ENV = "api-side";
const API_COMMON = "api-common";
const PAGES_ENV = "pages-side";
const PAGES_COMMON = "pages-common";
const SIDECAR_ENV = "sidecar-side";
const SIDECAR_COMMON = "sidecar-common";

// test files run by the project's own vitest
const apiTest = () => `
  import { expect, test } from "vitest";
  import { prepareHarness } from "_/test/api";

  const { client, route } = await prepareHarness("${ROUTE}");

  test("worker sees backend test env", { timeout: 60_000 }, () => {
    expect(process.env.TEST_ENV).toEqual("${API_ENV}");
    expect(process.env.COMMON_ENV).toEqual("${API_COMMON}");
  });

  test("route sees backend test env", { timeout: 60_000 }, async () => {
    const { body } = await client.GET();
    expect(body).toEqual({
      env: "${API_ENV}",
      common: "${API_COMMON}",
    });
  });
`;

const pagesTest = () => `
  import { expect, test } from "vitest";
  import { prepareHarness } from "_/test/pages";

  const { page, route } = await prepareHarness("${ROUTE}");

  test("worker sees frontend test env", { timeout: 60_000 }, () => {
    expect(process.env.TEST_ENV).toEqual("${PAGES_ENV}");
    expect(process.env.COMMON_ENV).toEqual("${PAGES_COMMON}");
  });

  test("SSR server sees frontend test env", { timeout: 60_000 }, async () => {
    const html = await fetch(page.href()).then((r) => r.text());
    expect(html).toContain("${PAGES_ENV}");
    expect(html).toContain("${PAGES_COMMON}");
    expect(html).not.toContain("${API_ENV}");
    expect(html).not.toContain("${API_COMMON}");
  });
`;

describe("vitest harness: env files", async ({ afterAll }) => {
  const project = await setupTestProject(
    { frontend: "react", backend: "hono" },
    {
      frontend: { ssr: true, test: { ssr: true, seed: false } },
      backend: { test: { seed: false } },
    },
  );

  const { createPath } = pathResolver(project.project, project.sourceFolder);

  const files = {
    api: createPath.api(ROUTE, "index.test.ts"),
    pages: createPath.pages(ROUTE, "index.test.ts"),
    sidecar: resolve(project.project.root, "src/worker/sidecar/env.test.ts"),
  };

  const beforeBuild = { ...process.env };

  const teardown = await project.bootstrapProject(async () => {
    const root = project.project.root;

    await writeFile(resolve(root, ".env.test"), "TEST_ENV=from-file\n", "utf8");

    await writeFile(
      resolve(root, ".env:backend"),
      `COMMON_ENV=${API_COMMON}\n`,
      "utf8",
    );

    await writeFile(
      resolve(root, ".env:frontend"),
      `COMMON_ENV=${PAGES_COMMON}\n`,
      "utf8",
    );

    await writeFile(
      resolve(root, ".env.test:backend"),
      `TEST_ENV=${API_ENV}\n`,
      "utf8",
    );

    await writeFile(
      resolve(root, ".env.test:frontend"),
      `TEST_ENV=${PAGES_ENV}\n`,
      "utf8",
    );

    await writeFile(
      resolve(root, ".env:sidecar"),
      `SIDECAR_COMMON=${SIDECAR_COMMON}\nSIDECAR_ORDER=scope-wide\n`,
      "utf8",
    );
    await writeFile(
      resolve(root, ".env.test:sidecar"),
      `SIDECAR_ENV=${SIDECAR_ENV}\nSIDECAR_ORDER=mode-scoped\n`,
      "utf8",
    );

    // a sidecar-only folder, tested through its own Vitest project
    await createSourceFolder(root, { name: "worker", sidecar: true });

    await writeFile(
      resolve(root, "src/worker/kosmo.config.ts"),
      `
        import { defineConfig } from "@kosmojs/dev";
        export default defineConfig({
          sidecar: { serve: false, test: true },
        });
      `,
      "utf8",
    );

    await writeFile(
      resolve(root, "src/worker/sidecar/env.test.ts"),
      `
        import { expect, test } from "vitest";
        test("sidecar sees its scoped env", () => {
          expect(process.env.SIDECAR_ENV).toEqual("${SIDECAR_ENV}");
          expect(process.env.SIDECAR_COMMON).toEqual("${SIDECAR_COMMON}");
          expect(process.env.SIDECAR_ORDER).toEqual("mode-scoped");
        });
      `,
      "utf8",
    );

    await project.createApiRoutes([{ name: ROUTE }], () => {
      return `
        import { defineRoute } from "_/api";
        export default defineRoute<"${ROUTE}">(({ GET }) => [
          GET((ctx) =>
            ctx.json({
              env: process.env.TEST_ENV ?? null,
              common: process.env.COMMON_ENV ?? null,
            }),
          ),
        ]);
      `;
    });

    await project.createPageRoutes([{ name: ROUTE }], () => {
      return `
        import { defineRoute } from "_/pages";

        export default defineRoute<"${ROUTE}">({
          load(): { env: string | null; common: string | null } {
            return {
              env: process.env.TEST_ENV ?? null,
              common: process.env.COMMON_ENV ?? null,
            };
          },
        });
      `;
    });

    await project.createPageRouteFiles(
      [{ name: ROUTE, file: "page" }],
      async () => {
        return () => {
          return `
            import { useLoaderData } from "_/use";

            export default function Page() {
            const { env, common } = useLoaderData();
            return <div id="env">{env}|{common}</div>;
            };
          `;
        };
      },
    );

    await writeFile(files.api, apiTest(), "utf8");
    await writeFile(files.pages, pagesTest(), "utf8");
  });

  // the build above runs with mode "test" and writes env files into this
  // process; drop them as the inner vitest reads the files itself
  for (const key of Object.keys(process.env)) {
    if (!(key in beforeBuild)) {
      delete process.env[key];
    }
  }

  const vitest = await createVitest({
    root: project.project.root,
    mode: "test",
    watch: false,
  });

  await vitest.standalone();

  afterAll(async () => {
    await vitest.close();
    await teardown();
  });

  const errorsOf = async (file: string) => {
    const { testModules, unhandledErrors }: TestRunResult =
      await vitest.runTestFiles([file]);

    const testModule = testModules.find(({ moduleId }) => moduleId === file);

    if (!testModule) {
      throw new Error(`${file} did not run`);
    }

    return [
      ...testModule.errors().map((error) => error.message),
      ...[...testModule.children.allTests()].flatMap((testCase) => {
        return (
          testCase.result().errors?.map((error) => {
            return `${testCase.fullName}: ${error.message}`;
          }) ?? []
        );
      }),
      ...unhandledErrors.map((error: any) => error.message),
    ];
  };

  test("backend loads the scoped env file", async () => {
    expect(await errorsOf(files.api)).toEqual([]);
  }, 120_000);

  test("pages worker and SSR server load the scoped env file", async () => {
    expect(await errorsOf(files.pages)).toEqual([]);
  }, 180_000);

  test("sidecar loads the scoped env file", async () => {
    expect(await errorsOf(files.sidecar)).toEqual([]);
  }, 120_000);
});
