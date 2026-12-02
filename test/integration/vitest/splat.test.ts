import { execFile } from "node:child_process";
import { writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, relative, resolve } from "node:path";

import { describe, expect, test } from "vitest";
import { createVitest, type TestRunResult } from "vitest/node";

import { pathResolver } from "@kosmojs/lib";

import { setupTestProject } from "../setup";

/**
 * Splat routes as the harness clients see them:
 *
 *   docs/{...path}                          a trailing whole-segment splat
 *   products/{...path}.[ext]/details        a splat in a mixed segment, followed by another segment
 *
 * A trailing splat is optional: the client and page.href take no params,
 * and an empty array means the same as leaving the splat out.
 * A mixed-segment splat still carries the suffix and later segments of its route.
 * */
const routes = ["docs/{...path}", "products/{...path}.[ext]/details"];

const apiTest = `
  import { expect, test } from "vitest";
  import { prepareHarness } from "_/test/api";

  const { clients } = await prepareHarness("docs/{...path}");

  const docs = clients["docs/{...path}"];
  const products = clients["products/{...path}.[ext]/details"];

  test("a trailing splat takes no params, an empty array, or segments", async () => {
    expect((await docs.GET()).body).toEqual({ params: {} });
    expect((await docs.GET([[]])).body).toEqual({ params: {} });
    expect((await docs.GET([["a", "b"]])).body).toEqual({
      params: { path: ["a", "b"] },
    });
  });

  test("a mixed-segment splat carries a suffix and later segments", async () => {
    expect((await products.GET([["a", "b"], "json"])).body).toEqual({
      params: { path: ["a", "b"], ext: "json" },
    });
  });
`;

const pagesTest = `
  import { expect, test } from "vitest";
  import { prepareHarness } from "_/test/pages";

  const { pages } = await prepareHarness("docs/{...path}");

  const docs = pages["docs/{...path}"];
  const products = pages["products/{...path}.[ext]/details"];

  const pathOf = (href: string) => new URL(href).pathname;

  test("a trailing splat takes no params, an empty array, or segments", () => {
    expect(pathOf(docs.href())).toMatch(/\\/docs$/);
    expect(docs.href([[]])).toEqual(docs.href());
    expect(pathOf(docs.href([["a", "b"]]))).toMatch(/\\/docs\\/a\\/b$/);
  });

  test("a mixed-segment splat carries a suffix and later segments", () => {
    expect(pathOf(products.href([["a", "b"], "json"]))).toMatch(
      /\\/products\\/a\\/b\\.json\\/details$/,
    );
    // @ts-expect-error ext is required
    void (() => products.href([["a", "b"]]));
  });
`;

const routeSource = `
  import { defineRoute } from "_/api";
  export default defineRoute(({ GET }) => [
    GET((ctx) => {
      ctx.body = { params: ctx.validated.params };
    }),
  ]);
`;

const pageSource = `
  export default function Page() {
    return <div>splat</div>;
  }
`;

// tsc errors reported against the given files, as tsc prints their paths
const typeErrorsIn = (project: string, files: Array<string>) => {
  const require = createRequire(import.meta.url);
  const pkgFile = require.resolve("typescript/package.json");
  const pkg = require(pkgFile);
  const tsc = resolve(dirname(pkgFile), pkg.bin.tsc || pkg.bin);

  return new Promise<Array<string>>((resolvePromise) => {
    execFile(
      process.execPath,
      [tsc, "--project", project, "--noEmit", "--pretty", "false"],
      { cwd: dirname(project) },
      (_error, stdout) => {
        const reported = files.map((file) => relative(dirname(project), file));
        resolvePromise(
          stdout.split("\n").filter((line) => {
            return reported.some((file) => line.startsWith(file));
          }),
        );
      },
    );
  });
};

describe("vitest harness: splat routes", async ({ afterAll }) => {
  const project = await setupTestProject(
    // koa matches path-to-regexp patterns directly, so it can route a request
    // that leaves out a splat before another segment; hono and h3 cannot
    { frontend: "react", backend: "koa" },
    {
      frontend: { test: { seed: false } },
      backend: { test: { seed: false } },
    },
  );

  const { createPath } = pathResolver(project.project, project.sourceFolder);

  const testFiles = [
    createPath.api(routes[0], "index.test.ts"),
    createPath.pages(routes[0], "index.test.ts"),
  ];

  const teardown = await project.bootstrapProject(async () => {
    await project.createApiRoutes(
      routes.map((name) => ({ name })),
      async () => () => routeSource,
    );
    await project.createPageRoutes(
      routes.map((name) => ({ name })),
      async () => () => pageSource,
    );
    await writeFile(testFiles[0], apiTest);
    await writeFile(testFiles[1], pagesTest);
  });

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

  test("calls typecheck, with @ts-expect-error marking the mandatory ones", async () => {
    const errors = await typeErrorsIn(
      createPath.src("tsconfig.json"),
      testFiles,
    );
    expect(errors, errors.join("\n")).toEqual([]);
  });

  test("calls build the expected paths and params", async () => {
    const { testModules, unhandledErrors }: TestRunResult =
      await vitest.runTestFiles(testFiles);

    // the result lists every module the vitest instance has run so far
    const requested = testModules.filter(({ moduleId }) => {
      return testFiles.includes(moduleId);
    });

    const failures = requested.flatMap((testModule) => {
      const errors = [
        ...testModule.errors(),
        ...[...testModule.children.allTests()].flatMap((testCase) => {
          return testCase.result().errors ?? [];
        }),
      ];
      return errors.map(({ message }) => `${testModule.moduleId}: ${message}`);
    });

    expect(failures, failures.join("\n")).toEqual([]);
    expect(unhandledErrors).toEqual([]);
    expect(requested.length).toEqual(testFiles.length);
  });
});
