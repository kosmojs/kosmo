import { join } from "node:path";

import got from "got";
import type { FRONTENDS } from "kosmojs";
import { expect, inject, type TestFunction } from "vitest";

import { setupTestProject } from "./setup";

type TestEntry = [name: string, runner: TestFunction];

export type TestGroup = {
  name: string;
  createHarness: () => Promise<{
    tests: Array<TestEntry>;
    teardown: () => Promise<void>;
  }>;
};

const mode = inject("MODE");

// SSR checks raw 3xx responses; CSR checks the same routes in a real browser.
export const skip = mode !== "ssr" && mode !== "csr";

type Frontend = keyof typeof FRONTENDS;

const TARGET_ROUTE = "redirect/target";
const TARGET_MARKER = "redirect-target-page";
const EXTERNAL_MARKER = "external-redirect-target";
const STRING_PATH_ROUTE = "redirect/string-path";
const STRING_URL_ROUTE = "redirect/string-url";
const FUNCTION_ROUTE = "redirect/function/[id]";
const SYNC_FUNCTION_ROUTE = "redirect/sync-function";
const NO_REDIRECT_ROUTE = "redirect/no-redirect";
const HOME_ROUTE = "redirect/home";

const REDIRECT_STATUSES = [301, 302, 303, 307, 308];

const targetPages: Record<Frontend, string> = {
  react: `export default function Page() { return <div>${TARGET_MARKER}</div>; }`,
  solid: `export default function Page() { return <div>${TARGET_MARKER}</div>; }`,
  vue: `<template><div>${TARGET_MARKER}</div></template>`,
  svelte: `<div>${TARGET_MARKER}</div>`,
  mdx: `# ${TARGET_MARKER}`,
};

const homePages = (href: string): Record<Frontend, string> => {
  return {
    react: `export default function Page() { return <a href="${href}">go redirect</a>; }`,
    solid: `export default function Page() { return <a href="${href}">go redirect</a>; }`,
    vue: `<template><a href="${href}">go redirect</a></template>`,
    svelte: `<a href="${href}">go redirect</a>`,
    mdx: `[go redirect](${href})`,
  };
};

// svelte/server and MDX have no stream renderer
const renderModesFor = (frontend: Frontend) => {
  if (mode !== "ssr") {
    return [undefined] as const;
  }
  return frontend === "svelte" || frontend === "mdx"
    ? (["string"] as const)
    : (["string", "stream"] as const);
};

export const createTestGroups = (frontend: Frontend) => {
  return renderModesFor(frontend).map((renderMode): TestGroup => {
    const createHarness = async () => {
      const {
        project,
        sourceFolder,
        bootstrapProject,
        createPageRoutes,
        createPageRouteFiles,
        withBrowserPage,
      } = await setupTestProject(
        { mode, frontend, backend: "hono" },
        {
          frontend: renderMode ? { ssr: { renderMode } } : {},
        },
      );

      const base = sourceFolder.config.frontend?.base ?? "/";
      const appOrigin = `http://${project.devHost}`;
      const targetPath = join(base, TARGET_ROUTE);

      const contracts: Record<string, string> = {
        [STRING_PATH_ROUTE]: `
          import { defineRoute } from "_/pages";
          export default defineRoute<"${STRING_PATH_ROUTE}">({
            redirect: ${JSON.stringify(targetPath)},
          });
        `,
        [STRING_URL_ROUTE]: `
          import { defineRoute } from "_/pages";
          export default defineRoute<"${STRING_URL_ROUTE}">({
            redirect: "https://example.com/redirect",
          });
        `,
        [FUNCTION_ROUTE]: `
          import { defineRoute } from "_/pages";
          export default defineRoute<
            "${FUNCTION_ROUTE}",
            [number],
            { page?: number; status?: number }
          >({
            async redirect({ params, query }) {
              throw new Response(null, {
                status: Number(query.status),
                headers: {
                  Location:
                    ${JSON.stringify(targetPath)} +
                    "?" +
                    params.id +
                    ":" +
                    query.page,
                },
              });
            },
          });
        `,
        [SYNC_FUNCTION_ROUTE]: `
          import { defineRoute } from "_/pages";
          export default defineRoute<"${SYNC_FUNCTION_ROUTE}">({
            redirect() {
              throw new Response(null, {
                status: 301,
                headers: { Location: ${JSON.stringify(targetPath)} },
              });
            },
          });
        `,
        [NO_REDIRECT_ROUTE]: `
          import { defineRoute } from "_/pages";
          export default defineRoute<"${NO_REDIRECT_ROUTE}">({
            redirect() {},
          });
        `,
      };

      const routes = [
        TARGET_ROUTE,
        STRING_PATH_ROUTE,
        STRING_URL_ROUTE,
        FUNCTION_ROUTE,
        SYNC_FUNCTION_ROUTE,
        NO_REDIRECT_ROUTE,
        HOME_ROUTE,
      ];

      const homePage = homePages(join(base, STRING_PATH_ROUTE))[frontend];

      const teardown = await bootstrapProject(async () => {
        await createPageRoutes(
          routes.map((name) => ({ name })),
          ({ name }) =>
            contracts[name] ??
            `import { defineRoute } from "_/pages"; export default defineRoute<"${name}">();`,
        );
        await createPageRouteFiles(
          routes.map((name) => ({ name, file: "page" })),
          async ({ name }) => {
            return () =>
              name === HOME_ROUTE ? homePage : targetPages[frontend];
          },
        );
      });

      const request = (path: string) => {
        return got(`http://${project.devHost}${join(base, path)}`, {
          followRedirect: false,
          throwHttpErrors: false,
          retry: { limit: 0 },
        });
      };

      const expectResponse = async (
        path: string,
        expected: { status?: number; location?: string; marker: string },
      ) => {
        if (mode === "ssr") {
          const response = await request(path);
          expect(
            [response.statusCode, response.headers.location],
            response.body.slice(0, 300),
          ).toEqual([expected.status ?? 200, expected.location]);
          expect(response.body).toContain(expected.marker);
          return;
        }

        await withBrowserPage(async ({ page, url }) => {
          await page.goto(url(path));

          if (expected.location) {
            const target = new URL(expected.location, appOrigin);
            const external = target.origin !== appOrigin;

            if (external) {
              await page.route(expected.location, (route) => {
                return route.fulfill({
                  status: 200,
                  contentType: "text/html",
                  body: `<div>${EXTERNAL_MARKER}</div>`,
                });
              });
              await page.waitForURL(expected.location);
            } else {
              await page.waitForURL((current) => {
                return (
                  decodeURIComponent(current.pathname + current.search) ===
                  decodeURIComponent(expected.location as string)
                );
              });
            }
          }

          await page.getByText(expected.marker).waitFor();
        });
      };

      const expectRedirect = async (
        path: string,
        status: number,
        location: string,
      ) => {
        if (mode === "ssr") {
          const response = await request(path);
          expect(
            [response.statusCode, response.headers.location],
            response.body.slice(0, 300),
          ).toEqual([status, location]);
          return;
        }

        await withBrowserPage(async ({ page, url }) => {
          const target = new URL(location, appOrigin);
          const external = target.origin !== appOrigin;

          if (external) {
            await page.route(location, (route) => {
              return route.fulfill({
                status: 200,
                contentType: "text/html",
                body: `<div>${EXTERNAL_MARKER}</div>`,
              });
            });
          }

          await page.goto(url(path));

          if (external) {
            await page.waitForURL(location);
          } else {
            await page.waitForURL((current) => {
              return (
                decodeURIComponent(current.pathname + current.search) ===
                decodeURIComponent(location)
              );
            });
          }

          await page
            .getByText(external ? EXTERNAL_MARKER : TARGET_MARKER)
            .waitFor();
        });
      };

      const expectNoRedirect = async (path: string) => {
        if (mode === "ssr") {
          const response = await request(path);
          expect(response.statusCode).toEqual(200);
          expect(response.body).toContain(TARGET_MARKER);
          return;
        }

        await withBrowserPage(async ({ page, url }) => {
          await page.goto(url(path));
          await page.getByText(TARGET_MARKER).waitFor();
          expect(page.url()).toBe(url(path));
        });
      };

      const expectClientNavigationRedirect = async () => {
        if (mode === "ssr") {
          const response = await request(HOME_ROUTE);
          expect(response.statusCode).toEqual(200);
          expect(response.body).toContain("go redirect");
          return;
        }

        await withBrowserPage(async ({ page, url }) => {
          await page.goto(url(HOME_ROUTE));
          await page.getByText("go redirect").click();
          await page.waitForURL(url(TARGET_ROUTE));
          await page.getByText(TARGET_MARKER).waitFor();
        });
      };

      const expectLinkPreloadStays = async () => {
        await withBrowserPage(async ({ page, url }) => {
          await page.goto(url(HOME_ROUTE));

          // what a router's link preloading reacts to
          const link = page.getByText("go redirect");
          await link.hover();
          await link.focus();

          // long enough for a redirect to leave the page
          await page.waitForTimeout(500);

          expect(page.url()).toBe(url(HOME_ROUTE));
        });
      };

      const expectLinkPreloadThenClickRedirects = async () => {
        await withBrowserPage(async ({ page, url }) => {
          await page.goto(url(HOME_ROUTE));

          const link = page.getByText("go redirect");
          await link.hover();
          await link.focus();

          // let any preload settle before following the link
          await page.waitForTimeout(500);
          expect(page.url()).toBe(url(HOME_ROUTE));

          await link.click();
          await page.waitForURL(url(TARGET_ROUTE));
          await page.getByText(TARGET_MARKER).waitFor();
        });
      };

      const tests: Array<TestEntry> = [
        [
          "the redirect target renders",
          async () => {
            await expectResponse(TARGET_ROUTE, { marker: TARGET_MARKER });
          },
        ],

        [
          "a redirect string path responds with a 302 to the target",
          async () => {
            await expectRedirect(STRING_PATH_ROUTE, 302, targetPath);
          },
        ],

        [
          "a redirect string URL responds with a 302 to the full URL",
          async () => {
            await expectRedirect(
              STRING_URL_ROUTE,
              302,
              "https://example.com/redirect",
            );
          },
        ],

        ...REDIRECT_STATUSES.map((status): TestEntry => {
          const path = () =>
            `${FUNCTION_ROUTE.replace("[id]", "not-a-number")}?status=${status}&page=nope`;

          return [
            `an async redirect function runs before validation with raw params/query and preserves ${status}`,
            async () => {
              await expectRedirect(
                path(),
                status,
                `${targetPath}?not-a-number:nope`,
              );
            },
          ];
        }),

        [
          "a sync redirect function throws a Response with its status",
          async () => {
            await expectRedirect(SYNC_FUNCTION_ROUTE, 301, targetPath);
          },
        ],

        [
          "a redirect function that returns normally lets the page render",
          async () => {
            await expectNoRedirect(NO_REDIRECT_ROUTE);
          },
        ],

        [
          "client-side navigation follows a redirect",
          async () => {
            await expectClientNavigationRedirect();
          },
        ],

        [
          "preloading a link to a redirecting route does not navigate",
          async () => {
            await expectLinkPreloadStays();
          },
        ],

        [
          "a preloaded link to a redirecting route still redirects on click",
          async () => {
            await expectLinkPreloadThenClickRedirects();
          },
        ],
      ];

      return {
        name:
          mode === "ssr"
            ? `${frontend}: ${renderMode} render`
            : `${frontend}: csr`,
        tests,
        teardown,
      };
    };

    return {
      name:
        mode === "ssr"
          ? `${frontend}: ${renderMode} render`
          : `${frontend}: csr`,
      createHarness,
    };
  });
};
