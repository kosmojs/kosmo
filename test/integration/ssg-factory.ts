import { writeFile } from "node:fs/promises";

import { load } from "cheerio";
import type { TestFunction } from "vitest";

import { defaults, type FRONTENDS } from "@kosmojs/core";
import { pathResolver, pathTokensFactory } from "@kosmojs/lib";

import { routes } from "./@fixtures/generic/routes";
import { setupTestProject } from "./setup";

type TestEntry = {
  route: (typeof routes)[number];
  params: Array<string>;
  name: string;
  runner: TestFunction;
};

export type TestGroup = {
  name: string;
  createHarness: () => Promise<{
    tests: Array<TestEntry>;
    teardown: () => Promise<void>;
  }>;
};

export const createTestGroups = ({
  frontend,
  template,
  index = ({ name, paramsVariants }) => {
    return paramsVariants.length
      ? `
        import { defineRoute, defineStaticParams } from "${defaults.libPrefix}/pages";

        export const staticParams = defineStaticParams<"${name}">(
          ${JSON.stringify(paramsVariants)}
        );

        export default defineRoute<"${name}">();
      `
      : "";
  },
  renderModes = ["string", "stream"],
}: {
  frontend: keyof typeof FRONTENDS;
  template: (a: {
    name: string;
    paramsVariants: Array<Array<unknown>>;
  }) => string;
  index?: (a: {
    name: string;
    paramsVariants: Array<Array<unknown>>;
  }) => string;
  renderModes?: Array<"string" | "stream">;
}) => {
  const testGroups: Array<TestGroup> = [];

  for (const renderMode of renderModes) {
    const createHarness = async () => {
      const {
        //
        project,
        sourceFolder,
        bootstrapProject,
        createPageRoutes,
        createPageRouteFiles,
        withPageResponse,
      } = await setupTestProject(
        { frontend },
        {
          frontend: {
            ssr: { renderMode },
          },
        },
      );

      const { createPath } = pathResolver(project, sourceFolder);

      const paramsVariantsFor = (name: string) => {
        const variants = routes.filter((e) => e.name === name);

        if (!variants.length) {
          return [];
        }

        const paramsVariants = variants.flatMap(({ params }) => {
          const values = Object.values(params);
          return values.length ? [values] : [];
        });

        if (paramsVariants.length) {
          const tokens = pathTokensFactory(name);
          if (
            !tokens.some(({ parts }) => {
              return parts.some((part) => {
                return part.type === "param" ? part.kind === "required" : false;
              });
            })
          ) {
            // there are params but none required, adding a variant with zero params
            paramsVariants.push([]);
          }
        }

        return paramsVariants;
      };

      const teardown = await bootstrapProject(async () => {
        await createPageRoutes(routes);
        await createPageRouteFiles(
          routes.map((e) => ({ ...e, file: "page" })),
          async ({ name }) => {
            return () => {
              return template({
                name,
                paramsVariants: paramsVariantsFor(name),
              });
            };
          },
        );

        if (index) {
          for (const name of new Set(routes.map(({ name }) => name))) {
            const paramsVariants = paramsVariantsFor(name);
            const source = paramsVariants.length
              ? index({ name, paramsVariants })
              : undefined;
            if (source) {
              await writeFile(createPath.pages(name, "index.ts"), source);
            }
          }
        }
      });

      const tests = routes.map((route) => {
        const runner: TestFunction = async ({ expect }) => {
          const { response } = await withPageResponse([
            route.name,
            route.params,
          ]);
          const $ = load(response.body);
          const content = $(`#content`).text();
          expect(content).toMatch(route.name);
        };

        const params = Object.values(route.params) as Array<string>;

        return {
          route,
          params,
          name: params.length
            ? `${route.name}: [ ${params.join(", ")} ]`
            : route.name,
          runner,
        };
      });

      return { tests, teardown };
    };

    testGroups.push({
      name: [frontend, renderMode].join(":"),
      createHarness,
    });
  }

  return testGroups;
};
