import { execFile } from "node:child_process";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, relative, resolve } from "node:path";

import { expect, inject, type TestFunction } from "vitest";

import type { FRONTENDS } from "@kosmojs/core";
import { pathExists, pathResolver } from "@kosmojs/lib";

import { contentPatternFor } from ".";
import { routes } from "./@fixtures/generic/routes";
import { setupTestProject } from "./setup";

type TestEntry = [name: string, runner: TestFunction];

export type TestGroup = {
  name: string;
  createHarness: () => Promise<{
    tests: Array<TestEntry>;
    teardown: () => Promise<void>;
  }>;
};

type Frontend = keyof typeof FRONTENDS;

const markerPattern = (marker: string) => {
  return new RegExp(`data-page-marker="${marker}"`);
};

/**
 * The routes this suite starts from, written before the project builds:
 * - seeded: a blank index.ts alone; generators seed it and its page file;
 * - kept: a page file of the user's next to a blank index.ts;
 * - orphan: a page file of the user's with no index.ts, so not a route.
 * The dev server then sees routes added and removed while it runs.
 * */
const SEEDED = "page-routes/seeded";
const KEPT = "page-routes/kept";
const ORPHAN = "page-routes/orphan";
const LATE = "page-routes/late";

// tsc errors reported against the index.ts files under `dir`, as tsc prints their paths
const indexTypeErrors = (tsconfig: string, dir: string) => {
  const require = createRequire(import.meta.url);
  const pkgFile = require.resolve("typescript/package.json");
  const pkg = require(pkgFile);
  const tsc = resolve(dirname(pkgFile), pkg.bin.tsc || pkg.bin);
  const prefix = relative(dirname(tsconfig), dir);

  return new Promise<Array<string>>((resolvePromise) => {
    execFile(
      process.execPath,
      [tsc, "--project", tsconfig, "--noEmit", "--pretty", "false"],
      { cwd: dirname(tsconfig) },
      (_error, stdout) => {
        resolvePromise(
          stdout.split("\n").filter((line) => {
            return line.startsWith(prefix) && line.includes("/index.ts(");
          }),
        );
      },
    );
  });
};

export const createTestGroups = (
  frontend: Frontend,
  {
    templateFactory,
    extension,
  }: {
    templateFactory: (name: string) => string;
    extension: string;
  },
): Array<TestGroup> => {
  const mode = inject("MODE");

  const createHarness = async () => {
    const {
      project,
      sourceFolder,
      bootstrapProject,
      withPageContent,
      withBrowserPage,
    } = await setupTestProject({ frontend });

    const { createPath } = pathResolver(project, sourceFolder);

    const routeFile = (name: string) => createPath.pages(name, "index.ts");

    const pageFile = (name: string) => {
      return createPath.pages(name, `page.${extension}`);
    };

    const read = (file: string) => readFile(file, "utf8").catch(() => "");

    // the page as served, or nothing when the route is not served
    const contentOf = async (name: string) => {
      try {
        const { content } = await withPageContent(name);
        return content;
      } catch {
        return "";
      }
    };

    const writeMarkerPage = async (name: string) => {
      await mkdir(createPath.pages(name), { recursive: true });
      await writeFile(pageFile(name), templateFactory(name), "utf8");
    };

    const teardown = await bootstrapProject(async () => {
      await mkdir(createPath.pages(SEEDED), { recursive: true });
      await writeFile(routeFile(SEEDED), "", "utf8");

      await writeMarkerPage(KEPT);
      await writeFile(routeFile(KEPT), "", "utf8");

      await writeMarkerPage(ORPHAN);
    });

    const tests: Array<TestEntry> = [
      [
        "a blank index.ts is seeded with the route definition",
        async () => {
          expect(await read(routeFile(SEEDED))).toContain(
            `defineRoute<"${SEEDED}">()`,
          );
        },
      ],

      [
        "the page file of a blank route is seeded and rendered",
        async () => {
          expect((await read(pageFile(SEEDED))).trim()).not.toBe("");
          expect(await contentOf(SEEDED)).toMatch(contentPatternFor(SEEDED));
        },
      ],

      [
        "a page file already there is kept and rendered",
        async () => {
          expect(await read(pageFile(KEPT))).toBe(templateFactory(KEPT));
          expect(await read(routeFile(KEPT))).toContain(
            `defineRoute<"${KEPT}">()`,
          );
          expect(await contentOf(KEPT)).toMatch(markerPattern(KEPT));
        },
      ],

      [
        "a page file without index.ts is not a route",
        async () => {
          expect(await pathExists(routeFile(ORPHAN))).toBe(false);
          expect(await read(pageFile(ORPHAN))).toBe(templateFactory(ORPHAN));
          expect(await contentOf(ORPHAN)).not.toMatch(markerPattern(ORPHAN));
        },
      ],
    ];

    if (mode !== "csr") {
      tests.push([
        "a page seeded by the build hydrates, the client bundle has it too",
        async () => {
          await withBrowserPage(async ({ page, url }) => {
            await page.goto(url(SEEDED));
            await page.waitForLoadState("networkidle");
            expect(await page.content()).toMatch(contentPatternFor(SEEDED));
          });
        },
      ]);
    }

    // the dev server watches pages, a build does not
    if (mode === "csr") {
      tests.push(
        [
          "seeded index.ts files typecheck",
          async () => {
            expect(
              await indexTypeErrors(
                createPath.src("tsconfig.json"),
                createPath.pages(),
              ),
            ).toEqual([]);
          },
        ],

        [
          "a blank index.ts added while serving becomes a route",
          async () => {
            await mkdir(createPath.pages(LATE), { recursive: true });
            await writeFile(routeFile(LATE), "", "utf8");

            await expect
              .poll(() => contentOf(LATE), { timeout: 5_000, interval: 500 })
              .toMatch(contentPatternFor(LATE));

            expect(await read(routeFile(LATE))).toContain(
              `defineRoute<"${LATE}">()`,
            );
          },
        ],

        [
          "an index.ts added next to a page file makes it a route",
          async () => {
            await writeFile(routeFile(ORPHAN), "", "utf8");

            await expect
              .poll(() => contentOf(ORPHAN), {
                timeout: 5_000,
                interval: 500,
              })
              .toMatch(markerPattern(ORPHAN));

            expect(await read(pageFile(ORPHAN))).toBe(templateFactory(ORPHAN));
          },
        ],

        [
          "deleting index.ts drops the route and leaves its page file alone",
          async () => {
            await rm(routeFile(KEPT));

            await expect
              .poll(() => contentOf(KEPT), { timeout: 5_000, interval: 500 })
              .not.toMatch(markerPattern(KEPT));

            expect(await read(pageFile(KEPT))).toBe(templateFactory(KEPT));
          },
        ],
      );
    }

    return { tests, teardown };
  };

  return [
    { name: "resolve routes", createHarness },
    {
      name: "routing rules",
      async createHarness() {
        const {
          //
          bootstrapProject,
          withPageContent,
          createPageRoutes,
          createPageRouteFiles,
        } = await setupTestProject({ frontend });

        const teardown = await bootstrapProject(async () => {
          await createPageRoutes(routes);
          await createPageRouteFiles(
            routes.map((e) => ({ ...e, file: "page" })),
          );
        });

        const tests: Array<TestEntry> = [
          [
            "should render nested static route with default template",
            async () => {
              const { path, content, contentPattern } = await withPageContent([
                "about",
              ]);
              expect(path).toBe("about");
              expect(content).toMatch(contentPattern);
            },
          ],

          [
            "should render deeply nested static route with default template",
            async () => {
              const { path, content, contentPattern } = await withPageContent([
                "blog/posts",
              ]);
              expect(path).toBe("blog/posts");
              expect(content).toMatch(contentPattern);
            },
          ],

          [
            "should render static route with extension",
            async () => {
              const { path, content, contentPattern } = await withPageContent([
                "blog/index.html",
              ]);
              expect(path).toBe("blog/index.html");
              expect(content).toMatch(contentPattern);
            },
          ],

          [
            "should render route with single required parameter",
            async () => {
              const { path, content, contentPattern } = await withPageContent([
                "users/[id]",
                { id: "123" },
              ]);
              expect(path).toBe("users/123");
              expect(content).toMatch(contentPattern);
            },
          ],

          [
            "should render route with multiple required parameters",
            async () => {
              const { path, content, contentPattern } = await withPageContent([
                "posts/[userId]/comments/[commentId]",
                { userId: "456", commentId: "789" },
              ]);
              expect(path).toBe("posts/456/comments/789");
              expect(content).toMatch(contentPattern);
            },
          ],

          [
            "should handle numeric parameter values",
            async () => {
              const { path, content, contentPattern } = await withPageContent([
                "users/[id]",
                { id: "999" },
              ]);
              expect(path).toBe("users/999");
              expect(content).toMatch(contentPattern);
            },
          ],

          [
            "should handle string parameter values",
            async () => {
              const { path, content, contentPattern } = await withPageContent([
                "users/[id]",
                { id: "john-doe" },
              ]);
              expect(path).toBe("users/john-doe");
              expect(content).toMatch(contentPattern);
            },
          ],

          [
            "should render route without optional parameter",
            async () => {
              const { path, content, contentPattern } = await withPageContent([
                "products/{category}",
              ]);
              expect(path).toBe("products");
              expect(content).toMatch(contentPattern);
            },
          ],

          [
            "should render route with optional parameter provided",
            async () => {
              const { path, content, contentPattern } = await withPageContent([
                "products/{category}",
                { category: "electronics" },
              ]);
              expect(path).toBe("products/electronics");
              expect(content).toMatch(contentPattern);
            },
          ],

          [
            "should handle multiple optional parameters",
            async () => {
              // With first parameter only
              {
                const { path, content, contentPattern } = await withPageContent(
                  ["search/{query}/{page}", { query: "laptops" }],
                );
                expect(path).toBe("search/laptops");
                expect(content).toMatch(contentPattern);
              }

              // With both parameters
              {
                const { path, content, contentPattern } = await withPageContent(
                  ["search/{query}/{page}", { query: "laptops", page: "2" }],
                );
                expect(path).toBe("search/laptops/2");
                expect(content).toMatch(contentPattern);
              }
            },
          ],

          [
            "should render route with splat parameter - single segment",
            async () => {
              const { path, content, contentPattern } = await withPageContent([
                "docs/{...path}",
                { path: ["getting-started"] },
              ]);
              expect(path).toBe("docs/getting-started");
              expect(content).toMatch(contentPattern);
            },
          ],

          [
            "should render route with splat parameter - multiple segments",
            async () => {
              const { path, content, contentPattern } = await withPageContent([
                "docs/{...path}",
                { path: ["api", "reference", "types"] },
              ]);
              expect(path).toBe("docs/api/reference/types");
              expect(content).toMatch(contentPattern);
            },
          ],

          [
            "should render route with splat parameter - deeply nested",
            async () => {
              const { path, content, contentPattern } = await withPageContent([
                "docs/{...path}",
                {
                  path: [
                    "guides",
                    "deployment",
                    "production",
                    "best-practices",
                  ],
                },
              ]);
              expect(path).toBe(
                "docs/guides/deployment/production/best-practices",
              );
              expect(content).toMatch(contentPattern);
            },
          ],

          [
            "should render without trailing slash",
            async () => {
              const { path, content } = await withPageContent("docs");
              expect(path).toBe("docs");
              expect(content).toMatch(contentPatternFor("docs/{...path}"));
            },
          ],

          [
            "should render with trailing slash",
            async () => {
              const { path, content } = await withPageContent("docs/");
              expect(path).toBe("docs/");
              expect(content).toMatch(contentPatternFor("docs/{...path}"));
            },
          ],

          [
            "should handle required + optional parameters",
            async () => {
              // Without optional
              {
                const { path, content, contentPattern } = await withPageContent(
                  [
                    "shop/[category]/{subcategory}",
                    { category: "electronics" },
                  ],
                );
                expect(path).toBe("shop/electronics");
                expect(content).toMatch(contentPattern);
              }

              // With optional
              {
                const { path, content, contentPattern } = await withPageContent(
                  [
                    "shop/[category]/{subcategory}",
                    { category: "electronics", subcategory: "laptops" },
                  ],
                );
                expect(path).toBe("shop/electronics/laptops");
                expect(content).toMatch(contentPattern);
              }
            },
          ],

          [
            "should handle required + splat parameters",
            async () => {
              const { path, content, contentPattern } = await withPageContent([
                "files/[bucket]/{...path}",
                {
                  bucket: "my-bucket",
                  path: ["folder", "subfolder", "file.txt"],
                },
              ]);
              expect(path).toBe("files/my-bucket/folder/subfolder/file.txt");
              expect(content).toMatch(contentPattern);
            },
          ],

          [
            "should prioritize static routes over dynamic routes",
            async () => {
              const { path, content, contentPattern } = await withPageContent([
                "priority/profile",
              ]);
              expect(path).toBe("priority/profile");
              expect(content).toMatch(contentPattern);
              expect(content).not.toMatch(contentPatternFor("priority/[id]"));
            },
          ],

          [
            "should match dynamic route for non-static values",
            async () => {
              const { path, content, contentPattern } = await withPageContent([
                "priority/[id]",
                { id: "123" },
              ]);
              expect(path).toBe("priority/123");
              expect(content).toMatch(contentPattern);
              expect(content).not.toMatch(
                contentPatternFor("priority/profile"),
              );
            },
          ],
        ];

        return { tests, teardown };
      },
    },
  ];
};
