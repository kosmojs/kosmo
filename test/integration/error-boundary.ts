import { load } from "cheerio";
import { inject, type TestFunction } from "vitest";

import type { FRONTENDS } from "@kosmojs/core";
import { pathResolver, render, renderToFile } from "@kosmojs/lib";

import * as templates from "./@fixtures/error-boundary/templates";
import { setupTestProject } from "./setup";

const mode = inject("MODE");

// Error boundaries catch on the client in every frontend; on the server the
// behavior diverges by frontend, so these assertions only hold under CSR.
export const skip = mode !== "csr";

const BOUNDARY_MESSAGE = "BOUNDARY_CAUGHT_ERROR";
const THROW_MESSAGE = "page exploded on purpose";

const routes = [
  { name: "guarded", file: "layout", params: {} },
  { name: "guarded/boom", file: "page", params: {} },
  { name: "guarded/ok", file: "page", params: {} },
] as const;

export const createHarness = async ({
  frontend,
}: {
  frontend: keyof typeof FRONTENDS;
}) => {
  const {
    project,
    sourceFolder,
    bootstrapProject,
    createPageRoutes,
    createPageRouteFiles,
    withPageContent,
  } = await setupTestProject({
    frontend,
    skip,
  });

  const teardown = await bootstrapProject(async () => {
    const { createPath } = pathResolver(project, sourceFolder);
    await createPageRoutes([...routes]);
    await createPageRouteFiles([...routes], async ({ name, file }) => {
      const context = {
        BOUNDARY_MESSAGE,
        THROW_MESSAGE,
      };
      if (frontend === "mdx") {
        await renderToFile(
          createPath.src("ErrorBoundary.tsx"),
          templates.mdxWrapper,
          context,
        );
      }
      if (file === "layout") {
        return () => render(templates[`${frontend}Layout`], context);
      }
      if (name === "guarded/boom") {
        return () => render(templates[`${frontend}Boom`], context);
      }
      return () => render(templates[`${frontend}Ok`], context);
    });
  });

  const tests: Array<[name: string, runner: TestFunction]> = [
    [
      "layout boundary catches a throwing child route",
      async ({ expect }) => {
        const { content } = await withPageContent(["guarded/boom"]);
        const $ = load(content);
        expect($("[data-boundary]").text()).toContain(BOUNDARY_MESSAGE);
        expect(content).not.toContain(THROW_MESSAGE);
      },
    ],

    [
      "a non-throwing child renders normally under the same layout",
      async ({ expect }) => {
        const { content } = await withPageContent(["guarded/ok"]);
        const $ = load(content);
        expect($("[data-ok]").text()).toContain("ok");
        expect($("[data-boundary]").length).toBe(0);
      },
    ],
  ];

  return {
    tests,
    teardown,
  };
};
