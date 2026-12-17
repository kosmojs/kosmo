import { type CheerioAPI, load } from "cheerio";
import { defaults, type FRONTENDS } from "kosmojs";
import { expect, inject, type TestFunction } from "vitest";

import { render } from "@kosmojs/lib";

import * as templates from "./@fixtures/loader/templates";
import { setupTestProject } from "./setup";

type Frontend = keyof typeof FRONTENDS;
type TestEntry = [name: string, runner: TestFunction];

const contracts = {
  loader: templates.contractLoader,
  "loader/[id]": templates.contractLoaderId,
  "loader/validate/[id]": templates.contractValidate,
  "loader/error": templates.contractError,
};

const routes = [
  { name: "loader", file: "page" },
  { name: "loader/[id]", file: "page" },
  { name: "loader/[id]", file: "layout" },
  { name: "loader/validate/[id]", file: "page" },
  { name: "loader/validate/[id]", file: "error" },
  { name: "loader/error", file: "page" },
  { name: "loader/error", file: "error" },
] as const;

const decode = (value: string | undefined) => {
  return (value ?? "")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
};

const pageDataFrom = ($: CheerioAPI) => {
  const element = $('[data-testid="loaded"]');
  return {
    id: element.attr("data-id"),
    idType: element.attr("data-id-type"),
    page: element.attr("data-page"),
    pageType: element.attr("data-page-type"),
    active: element.attr("data-active"),
    activeType: element.attr("data-active-type"),
    calls: element.attr("data-calls"),
  };
};

const errorFrom = ($: CheerioAPI) => {
  const element = $("[data-loader-error]");
  return {
    kind: element.attr("data-kind"),
    target: element.attr("data-target"),
    message: decode(element.attr("data-message")),
  };
};

/**
 * Route loader behavior shared by every frontend:
 * - index.ts owns the loader and its typed context
 * - validation runs before the loader
 * - page components read the route loader data with `useLoaderData`
 * - layouts are UI-only and do not load or validate route data
 * - client-side navigation reruns the loader with new params and query
 * - loader failures render the nearest `error.*` file
 *
 * Returns the project's `withBrowserPage` so a framework can add its own tests
 * on the same fixture project (e.g. Solid's link-hover preload).
 * */
export const createLoaderTests = async (
  frontend: Frontend,
  { errorPage }: { errorPage?: string } = {},
) => {
  const mode = inject("MODE");
  const link = `${defaults.srcPrefix}/components/Link`;

  const templateFor = (kind: "Error" | "Index" | "Layout" | "Page") => {
    if (kind === "Error" && errorPage) {
      return errorPage;
    }
    return templates[`${frontend}${kind}` as keyof typeof templates];
  };

  const {
    bootstrapProject,
    createPageRoutes,
    createPageRouteFiles,
    withPageContent,
    withBrowserPage,
  } = await setupTestProject({ frontend });

  const teardown = await bootstrapProject(async () => {
    await createPageRoutes(
      [
        { name: "loader" },
        { name: "loader/[id]" },
        { name: "loader/validate/[id]" },
        { name: "loader/error" },
      ],
      ({ name }) => contracts[name as keyof typeof contracts] ?? "",
    );

    await createPageRouteFiles([...routes], async ({ name, file }) => {
      return () => {
        const sourceFor = (kind: "Error" | "Index" | "Layout" | "Page") => {
          return render(templateFor(kind), { link, route: name });
        };
        if (file === "layout") {
          return sourceFor("Layout");
        }
        if (file === "error") {
          return sourceFor("Error");
        }
        return name === "loader" ? sourceFor("Index") : sourceFor("Page");
      };
    });
  });

  // SSR may fall back to the CSR shell for a failed render;
  // the browser sees the error file either way.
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

  const tests: Array<TestEntry> = [
    [
      "runs the loader with coerced params and query",
      async () => {
        const { content } = await withPageContent(
          "loader/7?page=2&active=true",
        );

        const $ = load(content);

        expect(pageDataFrom($)).toEqual({
          id: "7",
          idType: "number",
          page: "2",
          pageType: "number",
          active: "true",
          activeType: "boolean",
          calls: "1",
        });
        expect($('[data-testid="layout"]').length).toBe(1);
      },
    ],

    [
      "optional query values stay undefined in the loader context",
      async () => {
        const { content } = await withPageContent("loader/7");
        const $ = load(content);

        expect(pageDataFrom($)).toMatchObject({
          id: "7",
          idType: "number",
          page: "undefined",
          pageType: "undefined",
          active: "undefined",
          activeType: "undefined",
        });
      },
    ],

    [
      "invalid params or query validate before the loader and render the error file",
      async () => {
        const invalidQuery = load(
          await contentAt("loader/validate/7?page=abc"),
        );

        const queryError = errorFrom(invalidQuery);

        expect(queryError).toMatchObject({
          kind: "validation",
          target: "query",
        });

        expect(queryError.message.toLowerCase()).toContain("page");
        expect(queryError.message).not.toContain("loader should not run");

        const invalidParam = load(
          await contentAt("loader/validate/abc?page=2"),
        );

        const paramError = errorFrom(invalidParam);

        expect(paramError).toMatchObject({
          kind: "validation",
          target: "params",
        });

        expect(paramError.message).not.toContain("loader should not run");

        const valid = await withPageContent("loader/validate/7?page=2");
        const $ = load(valid.content);

        expect(pageDataFrom($)).toMatchObject({
          id: "7",
          idType: "number",
          page: "2",
          pageType: "number",
        });

        expect($("[data-loader-error]").length).toBe(0);
      },
    ],

    [
      "loader failures render the route error file",
      async () => {
        const $ = load(await contentAt("loader/error"));
        const error = errorFrom($);
        expect(error.kind).toBe("http");
        expect(error.message).toContain("loader failed");
      },
    ],

    [
      "client-side navigation reruns the loader with new params",
      async () => {
        await withBrowserPage(async ({ page, url, errors }) => {
          await page.goto(url("loader"));

          await page.waitForLoadState("networkidle");

          await page.click('[data-testid="to-2"]');

          await page.waitForSelector('[data-testid="loaded"][data-id="2"]');

          expect(
            await page
              .locator('[data-testid="loaded"]')
              .getAttribute("data-id-type"),
          ).toBe("number");

          await page.click('[data-testid="item-to-3"]');

          await page.waitForSelector('[data-testid="loaded"][data-id="3"]');

          expect(
            await page
              .locator('[data-testid="loaded"]')
              .getAttribute("data-id-type"),
          ).toBe("number");

          expect(await page.locator('[data-testid="layout"]').count()).toBe(1);

          const calls = await page.evaluate(() => {
            return (
              (window as { __loaderCalls?: Array<string> }).__loaderCalls ?? []
            );
          });

          expect(calls).toContain("2");
          expect(calls).toContain("3");
          expect(errors).toEqual([]);
        });
      },
    ],

    [
      "client-side navigation passes query to the loader and coerces it",
      async () => {
        await withBrowserPage(async ({ page, url, errors }) => {
          await page.goto(url("loader"));

          await page.waitForLoadState("networkidle");

          await page.click('[data-testid="to-query"]');

          await page.waitForSelector(
            '[data-testid="loaded"][data-id="4"][data-page="5"][data-active="true"]',
          );

          const loaded = page.locator('[data-testid="loaded"]');

          expect(await loaded.getAttribute("data-id-type")).toBe("number");
          expect(await loaded.getAttribute("data-page-type")).toBe("number");
          expect(await loaded.getAttribute("data-active-type")).toBe("boolean");
          expect(await page.locator('[data-testid="layout"]').count()).toBe(1);

          const calls = await page.evaluate(() => {
            return (
              (window as { __loaderCalls?: Array<string> }).__loaderCalls ?? []
            );
          });

          expect(calls).toContain("4:5");
          expect(errors).toEqual([]);
        });
      },
    ],
  ];

  return {
    tests,
    teardown,
    withBrowserPage,
  };
};
