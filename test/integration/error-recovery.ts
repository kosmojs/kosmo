import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

import { load } from "cheerio";
import got from "got";
import type { FRONTENDS, ProjectSettings, SourceFolder } from "kosmojs";
import { inject, type TestFunction } from "vitest";

import { pathResolver, render } from "@kosmojs/lib";

import * as templates from "./@fixtures/error-recovery/templates";
import { setupTestProject } from "./setup";

type TestEntry = [path: string, runner: TestFunction];

export type TestGroup = {
  name: string;
  createHarness: () => Promise<{
    tests: Array<TestEntry>;
    teardown: () => Promise<void>;
  }>;
};

const mode = inject("MODE");

/**
 * Operational error handling during SSR:
 * an error file renders the failure and the page answers the error's status -
 * route-specific error files first, then the root `pages/error.*` fallback.
 * Render errors belong to each framework.
 * This is a server-render concern, so the suite only runs under SSR.
 * */
export const skip = mode !== "ssr";

const OK_MESSAGE = "recovery-ok-payload";
const CAUGHT_MESSAGE = "recovery-caught-payload";
const BACKEND_FAILURE = "backend route failed on purpose";

const routes = [
  { name: "recover/ok", file: "page", params: {} },
  { name: "recover/fail", file: "page", params: {} },
  { name: "recover/handled", file: "page", params: {} },
  { name: "recover/caught", file: "page", params: {} },
] as const;

const apiRoutes = [{ name: "ok" }, { name: "fail" }];

const pageExtension: Record<keyof typeof FRONTENDS, string> = {
  react: "tsx",
  solid: "tsx",
  vue: "vue",
  svelte: "svelte",
  mdx: "mdx",
};

/**
 * Stream mode works the same way, for a failure before the shell.
 * Solid renders lazily, its loaders run as the page streams, past the shell,
 * where a failure can only be reported; mdx and svelte have no stream renderer.
 * */
const renderModesFor = (frontend: keyof typeof FRONTENDS) => {
  return ["react", "vue"].includes(frontend)
    ? (["string", "stream"] as const)
    : (["string"] as const);
};

/**
 * Errors the `onError` hook of the SSR entry received, in this process -
 * the SSR server runs in-process in tests.
 * */
const reported = (): Array<{ url: string; message: string }> => {
  const store = globalThis as { __kosmoReportedErrors?: Array<never> };
  store.__kosmoReportedErrors ??= [];
  return store.__kosmoReportedErrors;
};

/**
 * The seeded SSR entry, given an `onError` hook that records into `reported()`.
 * Every framework's entry returns its renderers from the same factory callback.
 * */
const withOnErrorHook = (source: string) => {
  const anchor = "export default renderFactory(() => {\n  return {\n";

  if (!source.includes(anchor)) {
    throw new Error("unexpected entry/server.ts layout");
  }

  return source.replace(anchor, () => {
    return `${anchor}    onError(error) {
      ((globalThis as any).__kosmoReportedErrors ??= []).push({
        url: error.url,
        message: error.message,
      });
    },
`;
  });
};

export const createTestGroups = ({
  frontend,
  tsqModes = frontend === "mdx" // no tanstack query on mdx
    ? [false]
    : [false, true],
}: {
  frontend: keyof typeof FRONTENDS;
  tsqModes?: Array<boolean>;
}) => {
  const testGroups: Array<TestGroup> = [];

  for (const renderMode of renderModesFor(frontend)) {
    for (const tsq of tsqModes) {
      /**
       * One group per frontend runs with an `onError` hook in its SSR entry;
       * the entry is seeded by the build, so that group builds twice.
       * The others report to the console, the default without a hook.
       * */
      const withHook = renderMode === "string" && !tsq;

      const createHarness = async () => {
        let rebuild: (() => Promise<void>) | undefined;

        const harness = await setupTestProject(
          {
            frontend,
            backend: "hono",
            skip,
            ...(withHook
              ? {
                  async beforeServe({ createPath }) {
                    const file = createPath.entry("server.ts");
                    await writeFile(
                      file,
                      withOnErrorHook(await readFile(file, "utf8")),
                    );
                    await rebuild?.();
                  },
                }
              : {}),
          },
          {
            frontend: {
              ssr: { renderMode },
              tanstack: { query: tsq ? true : false },
            },
          },
        );

        const {
          project,
          sourceFolder,
          bootstrapProject,
          buildProject,
          createApiRoutes,
          createPageRoutes,
          createPageRouteFiles,
        } = harness;

        rebuild = () => buildProject([sourceFolder]);

        const { createPath } = pathResolver(project, sourceFolder);

        const tests: Array<TestEntry> = [];

        const teardown = await bootstrapProject(async () => {
          await createApiRoutes(apiRoutes, async ({ name }) => {
            return render(
              name === "fail" ? templates.honoFail : templates.honoOk,
              { OK_MESSAGE },
            );
          });

          const variant = tsq ? "Tsq" : "";

          await createPageRoutes([...routes], ({ name }) => {
            if (name === "recover/caught") {
              return render(templates.caught, { name, CAUGHT_MESSAGE });
            }
            const endpoint = name === "recover/ok" ? "ok" : "fail";
            const template = tsq
              ? templates[`${frontend}IndexTsq` as never]
              : templates.index;
            return render(template, { name, endpoint });
          });

          await createPageRouteFiles([...routes], async ({ name }) => {
            // the caught route renders its loader data, with or without TanStack Query
            const pageVariant = name === "recover/caught" ? "" : variant;
            const endpoint = name === "recover/ok" ? "ok" : "fail";
            return () =>
              render(templates[`${frontend}Page${pageVariant}` as never], {
                OK_MESSAGE,
                endpoint,
              });
          });

          await writeFile(
            createPath.pages(
              "recover/handled",
              `error.${pageExtension[frontend]}`,
            ),
            render(templates[`${frontend}Error` as never]),
          );
        });

        /**
         * Requests a page, returning the errors the `onError` hook received meanwhile.
         * Reports past a streamed shell arrive once the stream ends, hence the wait.
         * */
        const requestReported = async (path: string) => {
          const before = reported().length;
          const response = await requestPage(project, sourceFolder, path);
          await new Promise((resolve) => setTimeout(resolve, 200));
          return { response, errors: reported().slice(before) };
        };

        tests.push([
          "ok route renders loader data into #app server-side",
          async ({ expect }) => {
            const { response, errors } = await requestReported("recover/ok");
            const $ = load(response.body);
            expect(response.statusCode).toBe(200);
            expect($("#app").text()).toContain(OK_MESSAGE);
            expect(errors).toEqual([]);
          },
        ]);

        tests.push([
          "a loader failure without a route error file renders the root error page",
          async ({ expect }) => {
            const { response, errors } = await requestReported("recover/fail");
            const $ = load(response.body);
            expect(response.statusCode).toBe(500);
            expect(response.headers["content-type"]).toMatch(/text\/html/);
            expect($("h1").text()).toContain("Something went wrong");
            expect(response.body).toContain("Request failed with status 500");
            // the backend failure itself never reaches the rendered page
            expect(response.body).not.toContain("500: Internal Server Error");
            expect($("main").text()).not.toContain(BACKEND_FAILURE);
            expect(response.body).not.toContain(OK_MESSAGE);
            // rendered by the root error file, so it is not reported
            expect(errors).toEqual([]);
          },
        ]);

        tests.push([
          "an unmatched URL renders the root error page with a 404 status",
          async ({ expect }) => {
            const { response, errors } = await requestReported(
              "recover/does-not-exist",
            );
            const $ = load(response.body);
            expect(response.statusCode).toBe(404);
            expect(response.headers["content-type"]).toMatch(/text\/html/);
            expect($("h1").text()).toContain("404 - Not Found");
            expect(errors).toEqual([]);
          },
        ]);

        tests.push([
          "a failed fetch with an error file renders it with the error's status",
          async ({ expect }) => {
            const { response, errors } =
              await requestReported("recover/handled");
            const $ = load(response.body);
            // the backend answered 500, and the page carries that status
            expect(response.statusCode).toBe(500);
            expect($('[data-error="handled"]').length).toBe(1);
            expect($("#app").text()).not.toContain(OK_MESSAGE);
            // rendered by an error file, so it is not reported
            expect(errors).toEqual([]);
          },
        ]);

        tests.push([
          "a fetch failure the loader catches itself does not fail the page",
          async ({ expect }) => {
            const { response, errors } =
              await requestReported("recover/caught");
            const $ = load(response.body);
            expect(response.statusCode).toBe(200);
            expect($("#app").text()).toContain(CAUGHT_MESSAGE);
            expect(errors).toEqual([]);
          },
        ]);

        return { tests, teardown };
      };

      testGroups.push({
        name: [frontend, renderMode, tsq ? "tsq" : "plain"].join(":"),
        createHarness,
      });
    }
  }

  return testGroups;
};

/**
 * Raw server response - no browser, no hydration wait.
 * Non-2xx responses are assertions, not thrown errors.
 * The timeout leaves room for the first request to load the SSR bundle and its fetch client,
 * which takes longer while other suites build in parallel.
 * */
const requestPage = async (
  project: ProjectSettings,
  sourceFolder: SourceFolder,
  path: string,
) => {
  const base = sourceFolder.config.frontend?.base;

  if (!base) {
    throw new Error("frontend not configured");
  }

  return got(`http://${project.devHost + join(base, path)}`, {
    throwHttpErrors: false,
    retry: { limit: 0 },
    timeout: { request: 15_000 },
  });
};
