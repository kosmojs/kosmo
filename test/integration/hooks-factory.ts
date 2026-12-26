import { posix } from "node:path";

import { load } from "cheerio";
import type { FRONTENDS } from "kosmojs";
import type { Page } from "playwright";
import { expect, type TestFunction } from "vitest";

import { setupTestProject } from "./setup";

type Frontend = keyof typeof FRONTENDS;
type TestEntry = [name: string, runner: TestFunction];

export type HooksTemplateData = {
  route: string;
};

const ROUTES = ["hooks/[id]", "hooks/archive/[id]", "hooks/[id]/edit"] as const;

const routePath = (route: string, id: string) => {
  return route.replace("[id]", id);
};

const routeSource = (route: string) => `
  import { defineRoute } from "_/pages";

  export default defineRoute<
    "${route}",
    [number],
    { page?: number; active?: boolean }
  >();
`;

const getterFrom = (content: string) => {
  const element = load(content)('[data-testid="getter"]');

  return {
    id: element.attr("data-id"),
    idType: element.attr("data-id-type"),
    page: element.attr("data-page"),
    pageType: element.attr("data-page-type"),
    active: element.attr("data-active"),
    activeType: element.attr("data-active-type"),
    extra: element.attr("data-extra"),
  };
};

const routeFrom = (content: string) => {
  const element = load(content)('[data-testid="route"]');

  return {
    name: element.attr("data-name"),
    id: element.attr("data-id"),
    idType: element.attr("data-id-type"),
    page: element.attr("data-page"),
    active: element.attr("data-active"),
    extra: element.attr("data-extra"),
    routeKeys: element.attr("data-route-keys"),
    routeValues: element.attr("data-route-values"),
    entryKeys: element.attr("data-entry-keys"),
    entryValues: element.attr("data-entry-values"),
  };
};

const waitForTestId = async (
  page: Page,
  testId: string,
  expected: Record<string, string>,
): Promise<void> => {
  await page.waitForFunction(
    ({ testId, expected }) => {
      const element = document.querySelector(`[data-testid="${testId}"]`);
      if (!element) {
        return false;
      }
      return Object.entries(expected).every(([attribute, value]) => {
        return element.getAttribute(`data-${attribute}`) === value;
      });
    },
    { testId, expected },
  );
};

const waitGetter = (page: Page, expected: Record<string, string>) => {
  return waitForTestId(page, "getter", expected);
};

const waitRoute = (page: Page, expected: Record<string, string>) => {
  return waitForTestId(page, "route", expected);
};

const setMarker = (page: Page) => {
  return page.evaluate(() => {
    (window as { __hooksMarker?: string }).__hooksMarker = "kept";
  });
};

const getMarker = (page: Page) => {
  return page.evaluate(() => {
    return (window as { __hooksMarker?: string }).__hooksMarker;
  });
};

/**
 * Shared tests for the derived `_/use` hooks:
 * - `useParams` and `useSearchParams` return `[getter, setter]` tuples
 * - getters coerce values from the page contract
 * - setters merge/preserve params and query, and navigate through the framework's router
 * - `replace` replaces the current history entry
 * - `useNavigate` navigates to any typed route tuple with query and replace
 * - `useRoute` and `useParamsEntries` expose raw route context
 *
 * Each engine supplies only its page template; the test ids and actions are fixed:
 * - `getter` with `data-id`, `data-id-type`, `data-page`, `data-page-type`,
 *   `data-active`, `data-active-type`, `data-extra`
 * - `route` with `data-name`, `data-id`, `data-id-type`, `data-page`,
 *   `data-active`, `data-extra`, `data-route-keys`, `data-route-values`,
 *   `data-entry-keys`, `data-entry-values`
 * - `set-params`, `set-params-query`, `set-params-replace`
 * - `set-query`, `clear-query`, `set-query-replace`
 * - `navigate-route`, `navigate-replace`
 * */
export const createHooksTests = async (
  frontend: Frontend,
  { template }: { template: (data: HooksTemplateData) => string },
) => {
  const {
    sourceFolder,
    bootstrapProject,
    createPageRoutes,
    createPageRouteFiles,
    withPageContent,
    withBrowserPage,
  } = await setupTestProject({ frontend });

  const base = sourceFolder.config.frontend?.base ?? "/";
  const expectedPath = (path: string) => posix.join(base, path);

  const teardown = await bootstrapProject(async () => {
    await createPageRoutes(
      ROUTES.map((name) => ({ name })),
      ({ name }) => routeSource(name),
    );
    await createPageRouteFiles(
      ROUTES.map((name) => ({ name, file: "page" })),
      async ({ name }) => {
        return () => template({ route: name });
      },
    );
  });

  const open = async (page: Page, url: string) => {
    await page.goto(url);
    await page.waitForLoadState("networkidle");
    await page.waitForSelector('[data-testid="getter"]', {
      state: "attached",
    });
    await setMarker(page);
  };

  const queryFrom = (page: Page) => {
    return Object.fromEntries(new URL(page.url()).searchParams);
  };

  const tests: Array<TestEntry> = [];

  for (const route of ROUTES) {
    const path = (id: string) => routePath(route, id);

    tests.push(
      [
        `${route}: getters return coerced params and query`,
        async () => {
          const { content } = await withPageContent(
            `${path("1")}?page=2&active=true&extra=x`,
          );

          expect(getterFrom(content)).toEqual({
            id: "1",
            idType: "number",
            page: "2",
            pageType: "number",
            active: "true",
            activeType: "boolean",
            extra: "x",
          });
          expect(routeFrom(content)).toEqual({
            name: route,
            id: "1",
            idType: "string",
            page: "2",
            active: "true",
            extra: "x",
            routeKeys: "id",
            routeValues: "1",
            entryKeys: "id",
            entryValues: "1",
          });

          const { content: bare } = await withPageContent(path("1"));

          expect(getterFrom(bare)).toEqual({
            id: "1",
            idType: "number",
            page: "undefined",
            pageType: "undefined",
            active: "undefined",
            activeType: "undefined",
            extra: "undefined",
          });
          expect(routeFrom(bare)).toEqual({
            name: route,
            id: "1",
            idType: "string",
            page: "undefined",
            active: "undefined",
            extra: "undefined",
            routeKeys: "id",
            routeValues: "1",
            entryKeys: "id",
            entryValues: "1",
          });
        },
      ],

      [
        `${route}: setters navigate to the same route and merge params and query`,
        async () => {
          await withBrowserPage(async ({ page, url, errors }) => {
            await open(page, url(`${path("1")}?page=2&active=true&extra=x`));

            expect(new URL(page.url()).pathname).toBe(expectedPath(path("1")));
            expect(queryFrom(page)).toEqual({
              page: "2",
              active: "true",
              extra: "x",
            });

            // setParams merges over the current params and preserves the query
            await page.click('[data-testid="set-params"]');
            await waitGetter(page, {
              id: "2",
              "id-type": "number",
              page: "2",
              "page-type": "number",
              active: "true",
              "active-type": "boolean",
              extra: "x",
            });

            expect(new URL(page.url()).pathname).toBe(expectedPath(path("2")));
            expect(queryFrom(page)).toEqual({
              page: "2",
              active: "true",
              extra: "x",
            });
            expect(await getMarker(page)).toBe("kept");

            // setQuery merges into the current query
            await page.click('[data-testid="set-query"]');
            await waitGetter(page, {
              id: "2",
              page: "3",
              "page-type": "number",
              active: "true",
              "active-type": "boolean",
              extra: "x",
            });

            expect(new URL(page.url()).pathname).toBe(expectedPath(path("2")));
            expect(queryFrom(page)).toEqual({
              page: "3",
              active: "true",
              extra: "x",
            });

            // nullish/empty values remove keys while keeping the rest
            await page.click('[data-testid="clear-query"]');
            await waitGetter(page, {
              id: "2",
              page: "3",
              "page-type": "number",
              active: "undefined",
              "active-type": "undefined",
              extra: "undefined",
            });

            expect(queryFrom(page)).toEqual({ page: "3" });

            // setParams accepts an explicit query replacement
            await page.click('[data-testid="set-params-query"]');
            await waitGetter(page, {
              id: "3",
              "id-type": "number",
              page: "7",
              "page-type": "number",
              active: "undefined",
              "active-type": "undefined",
              extra: "undefined",
            });

            expect(new URL(page.url()).pathname).toBe(expectedPath(path("3")));
            expect(queryFrom(page)).toEqual({ page: "7" });
            expect(await getMarker(page)).toBe("kept");
            expect(errors).toEqual([]);
          });
        },
      ],

      [
        `${route}: setters replace the current history entry with replace`,
        async () => {
          await withBrowserPage(async ({ page, url, errors }) => {
            await open(page, url(path("1")));

            await page.click('[data-testid="set-params"]');
            await waitGetter(page, { id: "2", "id-type": "number" });
            expect(new URL(page.url()).pathname).toBe(expectedPath(path("2")));

            await page.click('[data-testid="set-params-replace"]');
            await waitGetter(page, { id: "4", "id-type": "number" });
            expect(new URL(page.url()).pathname).toBe(expectedPath(path("4")));

            await page.click('[data-testid="set-query-replace"]');
            await waitGetter(page, {
              id: "4",
              page: "4",
              "page-type": "number",
            });
            expect(new URL(page.url()).pathname).toBe(expectedPath(path("4")));
            expect(queryFrom(page)).toEqual({ page: "4" });

            await page.goBack();
            await waitGetter(page, { id: "1", "id-type": "number" });
            expect(new URL(page.url()).pathname).toBe(expectedPath(path("1")));

            await page.goForward();
            await waitGetter(page, {
              id: "4",
              page: "4",
              "page-type": "number",
            });
            expect(new URL(page.url()).pathname).toBe(expectedPath(path("4")));
            expect(queryFrom(page)).toEqual({ page: "4" });
            expect(await getMarker(page)).toBe("kept");
            expect(errors).toEqual([]);
          });
        },
      ],

      [
        `${route}: useRoute and useParamsEntries expose raw route context and follow navigation`,
        async () => {
          await withBrowserPage(async ({ page, url, errors }) => {
            await open(page, url(`${path("1")}?page=2&active=true&extra=x`));

            await waitRoute(page, {
              name: route,
              id: "1",
              "id-type": "string",
              page: "2",
              active: "true",
              extra: "x",
              "route-keys": "id",
              "route-values": "1",
            });

            // same-route param change: useRoute stays live; useParamsEntries snapshots
            await page.click('[data-testid="set-params"]');
            await waitGetter(page, { id: "2", "id-type": "number" });
            await waitRoute(page, {
              name: route,
              id: "2",
              "id-type": "string",
              page: "2",
              active: "true",
              extra: "x",
              "route-keys": "id",
              "route-values": "2",
            });

            // same-route query change: raw searchParams update with the URL
            await page.click('[data-testid="set-query"]');
            await waitGetter(page, {
              id: "2",
              page: "3",
              "page-type": "number",
            });
            await waitRoute(page, {
              name: route,
              id: "2",
              page: "3",
              active: "true",
              extra: "x",
              "route-values": "2",
            });

            await page.click('[data-testid="clear-query"]');
            await waitGetter(page, {
              id: "2",
              page: "3",
              "page-type": "number",
              active: "undefined",
              extra: "undefined",
            });
            await waitRoute(page, {
              name: route,
              id: "2",
              page: "3",
              active: "undefined",
              extra: "undefined",
            });

            expect(errors).toEqual([]);
          });
        },
      ],

      [
        `${route}: useNavigate navigates to typed route tuples and replaces history entries`,
        async () => {
          await withBrowserPage(async ({ page, url, errors }) => {
            await open(page, url(`${path("1")}?page=2&active=true&extra=x`));

            // navigate() takes any route tuple, with query and replace options
            await page.click('[data-testid="navigate-route"]');
            await waitGetter(page, {
              id: "9",
              "id-type": "number",
              page: "5",
              "page-type": "number",
              active: "undefined",
              "active-type": "undefined",
              extra: "undefined",
            });

            expect(new URL(page.url()).pathname).toBe(
              expectedPath("hooks/archive/9"),
            );
            expect(queryFrom(page)).toEqual({ page: "5" });
            await waitRoute(page, {
              name: "hooks/archive/[id]",
              id: "9",
              "id-type": "string",
              page: "5",
              active: "undefined",
              extra: "undefined",
              "route-keys": "id",
              "route-values": "9",
            });
            expect(await getMarker(page)).toBe("kept");

            await page.click('[data-testid="navigate-replace"]');
            await waitGetter(page, { id: "6", "id-type": "number" });
            expect(new URL(page.url()).pathname).toBe(expectedPath("hooks/6"));
            expect(queryFrom(page)).toEqual({});
            await waitRoute(page, {
              name: "hooks/[id]",
              id: "6",
              "id-type": "string",
              page: "undefined",
              active: "undefined",
              extra: "undefined",
              "route-keys": "id",
              "route-values": "6",
            });

            await page.goBack();
            await waitGetter(page, {
              id: "1",
              "id-type": "number",
              page: "2",
              "page-type": "number",
              active: "true",
              "active-type": "boolean",
              extra: "x",
            });
            expect(new URL(page.url()).pathname).toBe(expectedPath(path("1")));
            expect(queryFrom(page)).toEqual({
              page: "2",
              active: "true",
              extra: "x",
            });
            await waitRoute(page, {
              name: route,
              id: "1",
              page: "2",
              active: "true",
              extra: "x",
              "route-values": "1",
            });

            await page.goForward();
            await waitGetter(page, { id: "6", "id-type": "number" });
            expect(new URL(page.url()).pathname).toBe(expectedPath("hooks/6"));
            await waitRoute(page, {
              name: "hooks/[id]",
              id: "6",
              "route-values": "6",
            });
            expect(await getMarker(page)).toBe("kept");
            expect(errors).toEqual([]);
          });
        },
      ],
    );
  }

  return { tests, teardown };
};
