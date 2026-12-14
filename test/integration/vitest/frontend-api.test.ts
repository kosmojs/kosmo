import { writeFile } from "node:fs/promises";

import { describe, expect, test } from "vitest";
import { createVitest } from "vitest/node";

import { pathResolver } from "@kosmojs/lib";

import { setupTestProject } from "../setup";

const ROUTE = "echo";

const frontendTest = `
  import { expect, test } from "vitest";

  import { prepareHarness as prepareApiHarness } from "_/test/api";
  import { prepareHarness } from "_/test/pages";

  const { clients } = await prepareApiHarness("${ROUTE}");
  const { page } = await prepareHarness("${ROUTE}");

  test("frontend test can use API harness clients", async () => {
    const { body, response } = await clients["${ROUTE}"].POST([], {
      json: { value: "from-test" },
    });

    expect(response.status).toEqual(200);
    expect(body).toEqual({ value: "from-test" });

    const html = await fetch(page.href()).then((response) => response.text());
    expect(html).toContain("echo page");
  });
`;

describe("frontend test uses the API harness", async ({ afterAll }) => {
  const project = await setupTestProject(
    { frontend: "react", backend: "hono" },
    {
      frontend: { ssr: true, test: { ssr: true, seed: false } },
      backend: { test: { seed: false } },
    },
  );

  const { createPath } = pathResolver(project.project, project.sourceFolder);

  const teardown = await project.bootstrapProject(async () => {
    await project.createApiRoutes([{ name: ROUTE }], () => {
      return `
        import { defineRoute } from "_/api";

        export default defineRoute<"${ROUTE}">(({ GET, POST }) => [
          GET((ctx) => ctx.json({ value: "api" })),
          POST<{ json: { value: string } }>((ctx) => {
            return ctx.json({ value: ctx.validated.json.value });
          }),
        ]);
      `;
    });

    await project.createPageRoutes([{ name: ROUTE }], () => {
      return `
        import { defineRoute } from "_/pages";

        export default defineRoute<"${ROUTE}">();
      `;
    });

    await project.createPageRouteFiles(
      [{ name: ROUTE, file: "page" }],
      async () => () =>
        `
        export default function Page() {
          return <div>echo page</div>;
        }
      `,
    );
  });

  const testFile = createPath.pages(ROUTE, "index.test.ts");
  await writeFile(testFile, frontendTest, "utf8");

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

  test("runs the frontend test with API clients", async () => {
    const result = await vitest.runTestFiles([testFile]);
    const module = result.testModules.find(({ moduleId }) => {
      return moduleId === testFile;
    });

    expect(module?.ok(), module?.ok() ? "" : "inner test failed").toBe(true);
    expect(result.unhandledErrors).toEqual([]);
  });
});
