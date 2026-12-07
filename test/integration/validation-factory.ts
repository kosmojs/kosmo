import { mkdir, writeFile } from "node:fs/promises";

import { expect, inject, type TestFunction } from "vitest";

import type { FRONTENDS } from "@kosmojs/core";
import { pathResolver } from "@kosmojs/lib";

import { setupTestProject } from "./setup";

type Frontend = keyof typeof FRONTENDS;
type TestEntry = [name: string, runner: TestFunction];

export type TestGroup = {
  name: string;
  createHarness: () => Promise<{
    tests: Array<TestEntry>;
    teardown: () => Promise<void>;
  }>;
};

const contract = (
  name: string,
  params = "[number]",
  query = "{ page?: number; active?: boolean }",
) => `
import { defineRoute } from "_/pages";

export default defineRoute<"${name}", ${params}, ${query}>();
`;

type RouteSpec = {
  params?: string;
  query?: string;
  error?: string;
};

const routes: Record<string, RouteSpec> = {
  "validation/flags": {
    params: "[]",
    query: "{ page?: number; active?: boolean }",
    error: "flags",
  },
  "validation/coerce": {
    params: "[]",
    query:
      "{ page?: number; ratio?: number; active?: boolean; label?: string }",
    error: "coerce",
  },
  "validation/required": {
    params: "[]",
    query: "{ q: string }",
    error: "required",
  },
  "validation/refined": {
    params: "[]",
    query:
      '{ page?: VRefine<number, { minimum: 1; maximum: 10; multipleOf: 1 }>; name?: VRefine<string, { minLength: 3; pattern: "^[a-z]+$" }> }',
    error: "refined",
  },
  "validation/literal": {
    params: "[]",
    query: '{ sort?: "name" | "created" }',
    error: "literal",
  },
  "validation/arrays": {
    params: "[]",
    query: "{ ids?: Array<number>; flags?: Array<boolean> }",
    error: "arrays",
  },
  "validation/optional/{id}": {
    params: "[number]",
    query: "{}",
    error: "optional",
  },
  "validation/splat/{...path}": {
    params: "[number]",
    query: "{}",
    error: "splat",
  },
  "validation/multi/[id]/[view]": {
    params: '[number, "profile" | "settings"]',
    query: "{}",
    error: "multi",
  },
  "validation/params-only/[id]": {
    params: "[number]",
    query: "{}",
    error: "params-only",
  },
  "validation/query-only": {
    params: "[]",
    query: "{ page?: number; active?: boolean }",
    error: "query-only",
  },
  "validation/raw": {
    params: "[]",
    query: "{}",
  },
  "validation/no-hooks": {
    params: "[]",
    query: "{ page?: number; active?: boolean }",
    error: "no-hooks",
  },
  "validation/before-loader": {
    params: "[]",
    query: '{ filter?: "known" }',
    error: "before-loader",
  },
  "validation/layout": {
    params: "[]",
    query: "{ page?: number }",
    error: "layout",
  },
  "validation/layout/child": {
    params: "[]",
    query: "{ page?: number }",
  },
  "validation/layout-fail": {
    params: "[]",
    query: "{ page?: number }",
    error: "layout-fail",
  },
  "validation/layout-fail/child": {
    params: "[]",
    query: "{ page?: number }",
    error: "layout-child",
  },
  "validation/layout-loader": {
    params: "[]",
    query: "{}",
    error: "layout-loader",
  },
  "validation/layout-loader/child": {
    params: "[]",
    query: "{}",
    error: "layout-loader-child",
  },
  "validation/[id]/layout-only/child": {
    params: "[number]",
    query: "{ page?: number }",
    error: "layout-only-child",
  },
};

const pagePattern = /data-page="validation"/;
const noHooksPattern = /data-page="no-hooks"/;
const resultPattern = /<pre[^>]*data-result[^>]*>([\s\S]*?)<\/pre>/;
const errorPattern = (marker: string) => new RegExp(`data-error="${marker}"`);

const decodeText = (value: string) => {
  return value
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
};

const valuesFrom = (content: string) => {
  const match = content.match(resultPattern);
  if (!match) {
    throw new Error(
      `No data-result found in page output: ${content.slice(0, 4000)}`,
    );
  }
  return JSON.parse(decodeText(match[1]));
};

export const createTestGroups = (
  frontend: Frontend,
  {
    templateFactory,
    errorTemplateFactory,
    layoutTemplateFactory,
    extension,
    /**
     * Whether a layout's own render failure is caught by its error file.
     * React, Solid and Vue wrap layout routes in a guard; Svelte and MDX
     * render layouts outside one, so a layout hook failure is not contained.
     * */
    supportsLayoutFailure = false,
    supportsLayoutLoaderFailure = false,
  }: {
    templateFactory: (name: string) => string;
    errorTemplateFactory: (name: string) => string;
    layoutTemplateFactory?: (name: string) => string | undefined;
    extension: string;
    supportsLayoutFailure?: boolean;
    /**
     * Whether a rejecting layout loader is caught by its error file.
     * React Router awaits route loaders and Vue's loader guard records
     * operational failures; Solid does not await preload and Svelte/MDX
     * run layout loaders outside a try block.
     * */
    supportsLayoutLoaderFailure?: boolean;
  },
): Array<TestGroup> => {
  const mode = inject("MODE");

  const createHarness = async () => {
    const {
      project,
      sourceFolder,
      bootstrapProject,
      withPageContent,
      withPageResponse,
      withBrowserPage,
    } = await setupTestProject({ frontend });

    const { createPath } = pathResolver(project, sourceFolder);

    const writeRoute = async (
      name: string,
      error?: string,
      contractSource = contract(name),
    ) => {
      const folder = createPath.pages(name);

      await mkdir(folder, { recursive: true });

      await writeFile(createPath.pages(name, "index.ts"), contractSource);

      await writeFile(
        createPath.pages(name, `page.${extension}`),
        templateFactory(name),
      );

      const layout = layoutTemplateFactory?.(name);

      if (layout) {
        await writeFile(createPath.pages(name, `layout.${extension}`), layout);
      }

      if (error) {
        await writeFile(
          createPath.pages(name, `error.${extension}`),
          errorTemplateFactory(error),
        );
      }
    };

    // a layout-only folder has no page of its own; it inherits the nearest
    // error file from an ancestor folder
    const writeLayoutOnly = async (name: string) => {
      const layout = layoutTemplateFactory?.(name);

      if (!layout) {
        return;
      }

      const folder = createPath.pages(name);

      await mkdir(folder, { recursive: true });
      await writeFile(createPath.pages(name, `layout.${extension}`), layout);
    };

    const teardown = await bootstrapProject(async () => {
      await writeRoute("validation/[id]", "validation");
      await writeRoute("validation/[id]/inherited");
      await writeRoute("validation/[id]/own", "own");
      await writeRoute("validation/props/[id]", "props");
      await writeLayoutOnly("validation/[id]/layout-only");

      for (const [name, spec] of Object.entries(routes)) {
        await writeRoute(
          name,
          spec.error,
          contract(name, spec.params, spec.query),
        );
      }
    });

    // SSR may fall back to the CSR shell for a failed render; the browser sees
    // the error file either way, so error assertions go through the browser there.
    const contentAt = async (path: string) => {
      if (mode !== "ssr") {
        return (await withPageContent(path)).content;
      }

      let content = "";

      await withBrowserPage(async ({ page, url }) => {
        await page.goto(url(path));
        await page.waitForLoadState("networkidle");
        content = await page.content();
      });

      return content;
    };

    const valuesAt = async (path: string) => {
      const { content } = await withPageContent(path);
      return valuesFrom(content);
    };

    const errorAttrsAt = async (path: string) => {
      let attrs: Record<string, string | undefined> = {};

      await withBrowserPage(async ({ page, url }) => {
        await page.goto(url(path));
        await page.waitForLoadState("networkidle");

        const locator = page.locator("[data-error]").first();

        if (await locator.count()) {
          attrs = await locator.evaluate((element) => {
            return { ...element.dataset };
          });
        }
      });

      return attrs;
    };

    const tests: Array<TestEntry> = [
      [
        "valid params and query are validated and coerced by _/use",
        async () => {
          const values = await valuesAt(
            "validation/123?page=2&active=true&utm_source=tests",
          );

          expect(values.params.id).toBe(123);
          expect(typeof values.params.id).toBe("number");
          expect(values.query.page).toBe(2);
          expect(typeof values.query.page).toBe("number");
          expect(values.query.active).toBe(true);
          expect(typeof values.query.active).toBe("boolean");
          expect(values.query.utm_source).toBe("tests");
        },
      ],

      [
        "boolean query values are coerced",
        async () => {
          const values = await valuesAt("validation/123?active=false");

          expect(values.query.active).toBe(false);
          expect(typeof values.query.active).toBe("boolean");
        },
      ],

      [
        "optional query keys may be omitted",
        async () => {
          const values = await valuesAt("validation/123");

          expect(values.params.id).toBe(123);
          expect(values.query.page).toBeUndefined;
          expect(values.query.active).toBeUndefined;
        },
      ],

      [
        "numeric params use Number() coercion",
        async () => {
          const negative = await valuesAt("validation/-1");
          expect(negative.params.id).toBe(-1);

          const decimal = await valuesAt("validation/4.5");
          expect(decimal.params.id).toBe(4.5);
        },
      ],

      [
        "numeric params accept exponent notation",
        async () => {
          const values = await valuesAt("validation/1e3");
          expect(values.params.id).toBe(1000);
        },
      ],

      [
        "an invalid param renders the route error file",
        async () => {
          const content = await contentAt("validation/abc");

          expect(content).toMatch(errorPattern("validation"));
          expect(content).not.toMatch(pagePattern);
        },
      ],

      [
        "an invalid query renders the route error file",
        async () => {
          const content = await contentAt("validation/123?page=abc");

          expect(content).toMatch(errorPattern("validation"));
          expect(content).not.toMatch(pagePattern);
        },
      ],

      [
        "optional params are absent by default",
        async () => {
          const values = await valuesAt("validation/optional");

          expect(values.params.id).toBeUndefined;
        },
      ],

      [
        "optional params are coerced when present",
        async () => {
          const values = await valuesAt("validation/optional/42");

          expect(values.params.id).toBe(42);
          expect(typeof values.params.id).toBe("number");
        },
      ],

      [
        "an invalid optional param renders the error file",
        async () => {
          const content = await contentAt("validation/optional/abc");

          expect(content).toMatch(errorPattern("optional"));
        },
      ],

      [
        "splat params are coerced element by element",
        async () => {
          const values = await valuesAt("validation/splat/1/2/3");

          expect(values.params.path).toEqual([1, 2, 3]);
        },
      ],

      [
        "a non-numeric splat segment fails validation",
        async () => {
          const content = await contentAt("validation/splat/1/x");

          expect(content).toMatch(errorPattern("splat"));
        },
      ],

      [
        "multiple params are coerced positionally",
        async () => {
          const values = await valuesAt("validation/multi/42/profile");

          expect(values.params.id).toBe(42);
          expect(values.params.view).toBe("profile");
        },
      ],

      [
        "a literal param refinement rejects other values",
        async () => {
          const content = await contentAt("validation/multi/42/other");

          expect(content).toMatch(errorPattern("multi"));
        },
      ],

      [
        "numeric and boolean query values are coerced",
        async () => {
          const values = await valuesAt(
            "validation/coerce?page=2&ratio=2.5&active=true&label=x&utm_source=tests",
          );

          expect(values.query.page).toBe(2);
          expect(values.query.ratio).toBe(2.5);
          expect(values.query.active).toBe(true);
          expect(values.query.label).toBe("x");
          expect(values.query.utm_source).toBe("tests");
        },
      ],

      [
        "query coercion follows Number()",
        async () => {
          const values = await valuesAt(
            "validation/coerce?page=1e3&ratio=0x10",
          );

          expect(values.query.page).toBe(1000);
          expect(values.query.ratio).toBe(16);
        },
      ],

      [
        "empty numeric query values coerce to zero",
        async () => {
          const values = await valuesAt("validation/coerce?page=");

          expect(values.query.page).toBe(0);
        },
      ],

      [
        "invalid numeric and boolean query values fail",
        async () => {
          for (const path of [
            "validation/coerce?page=abc",
            "validation/coerce?active=1",
            "validation/coerce?active=TRUE",
          ]) {
            const content = await contentAt(path);
            expect(content).toMatch(errorPattern("coerce"));
          }
        },
      ],

      [
        "query arrays are coerced element by element",
        async () => {
          const values = await valuesAt(
            "validation/arrays?ids=1&ids=2&flags=true&flags=false",
          );

          expect(values.query.ids).toEqual([1, 2]);
          expect(values.query.flags).toEqual([true, false]);
        },
      ],

      [
        "an invalid query array element fails validation",
        async () => {
          const content = await contentAt("validation/arrays?ids=1&ids=x");

          expect(content).toMatch(errorPattern("arrays"));
        },
      ],

      [
        "a required query key must be present",
        async () => {
          const content = await contentAt("validation/required");

          expect(content).toMatch(errorPattern("required"));
        },
      ],

      [
        "a required query key accepts a value",
        async () => {
          const values = await valuesAt("validation/required?q=ok");

          expect(values.query.q).toBe("ok");
        },
      ],

      [
        "VRefine query constraints accept values in range",
        async () => {
          const values = await valuesAt("validation/refined?page=5&name=abc");

          expect(values.query.page).toBe(5);
          expect(values.query.name).toBe("abc");
        },
      ],

      [
        "VRefine query constraints reject out-of-range values",
        async () => {
          for (const path of [
            "validation/refined?page=0",
            "validation/refined?page=11",
            "validation/refined?page=2.5",
            "validation/refined?name=ab",
            "validation/refined?name=ABC",
          ]) {
            const content = await contentAt(path);
            expect(content).toMatch(errorPattern("refined"));
          }
        },
      ],

      [
        "a literal query union accepts declared values",
        async () => {
          const values = await valuesAt("validation/literal?sort=created");

          expect(values.query.sort).toBe("created");
        },
      ],

      [
        "a literal query union rejects other values",
        async () => {
          const content = await contentAt("validation/literal?sort=other");

          expect(content).toMatch(errorPattern("literal"));
        },
      ],

      [
        "params-only routes do not validate query values",
        async () => {
          const values = await valuesAt("validation/params-only/42?page=abc");

          expect(values.params.id).toBe(42);
          expect(values.query.page).toBe("abc");
        },
      ],

      [
        "query-only routes validate query values",
        async () => {
          const values = await valuesAt("validation/query-only?page=2");
          expect(values.query.page).toBe(2);

          const content = await contentAt("validation/query-only?page=abc");
          expect(content).toMatch(errorPattern("query-only"));
        },
      ],

      [
        "routes without a contract keep raw values",
        async () => {
          const values = await valuesAt("validation/raw?page=abc&active=yes");

          expect(values.query.page).toBe("abc");
          expect(values.query.active).toBe("yes");
        },
      ],

      [
        "validation runs even when the page does not read the hooks",
        async () => {
          const content = await contentAt("validation/no-hooks?page=abc");
          expect(content).toMatch(errorPattern("no-hooks"));

          const valid = await withPageContent("validation/no-hooks?page=2");
          expect(valid.content).toMatch(noHooksPattern);
          expect(valid.content).not.toMatch(errorPattern("no-hooks"));
        },
      ],

      [
        "page validation runs before the loader",
        async () => {
          /**
           * The loader throws when it runs, so the error page tells which ran first:
           * `validation` means the contract stopped it,
           * `http` means it fetched with a query the page rejects and its failure won.
           * */
          const attrs = await errorAttrsAt(
            "validation/before-loader?filter=bogus",
          );

          expect(attrs.error).toBe("before-loader");
          expect(attrs.kind).toBe("validation");
          expect(attrs.message).toContain("filter");
          expect(attrs.message).not.toContain("loader should not run");
        },
      ],

      [
        "the loader runs when the page contract passes",
        async () => {
          const { content } = await withPageContent(
            "validation/before-loader?filter=known",
          );

          expect(content).toMatch(/data-page="before-loader"/);
          expect(content).not.toMatch(errorPattern("before-loader"));
        },
      ],

      [
        "a descendant without an error file uses the nearest ancestor",
        async () => {
          const content = await contentAt("validation/123/inherited?page=abc");

          expect(content).toMatch(errorPattern("validation"));
          expect(content).not.toMatch(pagePattern);
        },
      ],

      [
        "a descendant with its own error file uses it",
        async () => {
          const content = await contentAt("validation/abc/own");

          expect(content).toMatch(errorPattern("own"));
          expect(content).not.toMatch(pagePattern);
        },
      ],

      [
        "an error file in a layout folder covers descendant pages",
        async () => {
          const content = await contentAt("validation/layout/child?page=abc");

          expect(content).toMatch(errorPattern("layout"));
          expect(content).toMatch(/data-layout="layout"/);
          expect(content).not.toMatch(pagePattern);
        },
      ],

      [
        "a descendant page renders inside its layout",
        async () => {
          const { content } = await withPageContent(
            "validation/layout/child?page=2",
          );

          expect(content).toMatch(/data-layout="layout"/);
          expect(content).not.toMatch(errorPattern("layout"));
          expect(valuesFrom(content).query.page).toBe(2);
        },
      ],

      ...(supportsLayoutFailure
        ? ([
            [
              "a layout failure uses the layout error file",
              async () => {
                const content = await contentAt(
                  "validation/layout-fail/child?page=abc",
                );

                expect(content).toMatch(errorPattern("layout-fail"));
                expect(content).not.toMatch(errorPattern("layout-child"));
                expect(content).not.toMatch(/data-layout="fail"/);
              },
            ],

            [
              "a descendant page error file does not cover a layout failure",
              async () => {
                const attrs = await errorAttrsAt(
                  "validation/layout-fail/child?page=abc",
                );

                expect(attrs.error).toBe("layout-fail");
                expect(attrs.kind).toBe("validation");
              },
            ],

            [
              "a descendant page still renders under a layout that reads hooks",
              async () => {
                const { content } = await withPageContent(
                  "validation/layout-fail/child?page=2",
                );

                expect(content).toMatch(/data-layout="fail"/);
                expect(content).not.toMatch(errorPattern("layout-fail"));
                expect(valuesFrom(content).query.page).toBe(2);
              },
            ],

            [
              "a layout-only folder uses the nearest ancestor error file",
              async () => {
                const content = await contentAt(
                  "validation/123/layout-only/child?page=abc",
                );

                expect(content).toMatch(errorPattern("validation"));
                expect(content).not.toMatch(errorPattern("layout-only-child"));
                expect(content).not.toMatch(/data-layout="ancestor"/);
              },
            ],

            [
              "a layout-only folder renders its children when the contract passes",
              async () => {
                const { content } = await withPageContent(
                  "validation/123/layout-only/child?page=2",
                );

                expect(content).toMatch(/data-layout="ancestor"/);
                expect(content).not.toMatch(errorPattern("validation"));
                expect(valuesFrom(content).params.id).toBe(123);
                expect(valuesFrom(content).query.page).toBe(2);
              },
            ],
          ] as Array<TestEntry>)
        : []),

      ...(supportsLayoutLoaderFailure
        ? ([
            [
              "a rejecting layout loader uses the layout error file",
              async () => {
                const content = await contentAt(
                  "validation/layout-loader/child",
                );

                expect(content).toMatch(errorPattern("layout-loader"));
                expect(content).not.toMatch(
                  errorPattern("layout-loader-child"),
                );
              },
            ],

            [
              "a layout loader error reports the http kind",
              async () => {
                const attrs = await errorAttrsAt(
                  "validation/layout-loader/child",
                );

                expect(attrs.error).toBe("layout-loader");
                expect(attrs.kind).toBe("http");
                expect(attrs.message).toContain("layout loader failed");
              },
            ],
          ] as Array<TestEntry>)
        : []),

      [
        "the error page receives the validation error props",
        async () => {
          const attrs = await errorAttrsAt("validation/props/abc");

          expect(attrs.error).toBe("props");
          expect(attrs.kind).toBe("validation");
          expect(attrs.target).toBe("params");
          expect(attrs.route).toBe("validation/props/[id]");
          expect(attrs.message).toContain("id");

          expect(JSON.parse(attrs.params || "{}").id).toBe("abc");
          expect(JSON.parse(attrs.query || "{}")).toEqual({});
          expect(JSON.parse(attrs.errors || "[]").length).toBeGreaterThan(0);
        },
      ],

      [
        "the error page receives query error props",
        async () => {
          const attrs = await errorAttrsAt("validation/props/123?page=abc");

          expect(attrs.kind).toBe("validation");
          expect(attrs.target).toBe("query");
          expect(attrs.message).toContain("page");
          expect(JSON.parse(attrs.params || "{}").id).toBe("123");
          expect(JSON.parse(attrs.query || "{}").page).toBe("abc");
        },
      ],

      [
        "a validation error does not change the document status",
        async () => {
          const { response } = await withPageResponse("validation/abc");
          expect(response.statusCode).toBe(200);
        },
      ],

      ...(mode === "ssr"
        ? ([
            [
              "the validation error page is rendered on the server",
              async () => {
                /**
                 * A page-contract failure is caught before the loader, so the
                 * framework can render the error file in the server pass - it is
                 * not a hard render failure that degrades to the CSR shell.
                 * */
                const { response } = await withPageResponse(
                  "validation/props/123?page=abc",
                );

                expect(response.statusCode).toBe(200);
                expect(response.body).toMatch(errorPattern("props"));
              },
            ],
          ] as Array<TestEntry>)
        : []),

      [
        "the error page reports multiple field errors",
        async () => {
          const attrs = await errorAttrsAt(
            "validation/props/123?page=abc&active=1",
          );
          const errors = JSON.parse(attrs.errors || "[]");

          expect(errors.length).toBeGreaterThan(1);
        },
      ],
    ];

    return { tests, teardown };
  };

  return [{ name: `${frontend}: frontend validation`, createHarness }];
};
