import { writeFile } from "node:fs/promises";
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
 * If SSR fails (due to loader/fetch error or render failure),
 * the server returns the CSR fallback (index.html) without data,
 * allowing client-side rendering to take over.
 * This is a server-render concern, so the suite only runs under SSR.
 * */
export const skip = mode !== "ssr";

const OK_MESSAGE = "recovery-ok-payload";

const routes = [
  { name: "recover/ok", file: "page", params: {} },
  { name: "recover/fail", file: "page", params: {} },
  { name: "recover/handled", file: "page", params: {} },
  { name: "recover/crash", file: "page", params: {} },
] as const;

// routes whose loader succeeds
const okRoutes: Array<string> = ["recover/ok", "recover/crash"];

const apiRoutes = [{ name: "ok" }, { name: "fail" }];

const pageExtension: Record<keyof typeof FRONTENDS, string> = {
  react: "tsx",
  solid: "tsx",
  vue: "vue",
  svelte: "svelte",
  mdx: "mdx",
};

/**
 * Frontends where a page throwing while it renders fails the server render,
 * so the server falls back to the CSR shell.
 * React and Vue do not surface such a failure to the SSR server.
 * */
const crashFailsRender: Array<keyof typeof FRONTENDS> = [
  "solid",
  "svelte",
  "mdx",
];

/**
 * Stream mode falls back the same way, for a failure before the shell.
 * Solid renders lazily, its loaders run as the page streams, past the shell,
 * where a failure can only be reported; mdx and svelte have no stream renderer.
 * */
const renderModesFor = (frontend: keyof typeof FRONTENDS) => {
  return ["react", "vue"].includes(frontend)
    ? (["string", "stream"] as const)
    : (["string"] as const);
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
      const createHarness = async () => {
        const {
          project,
          sourceFolder,
          bootstrapProject,
          createApiRoutes,
          createPageRoutes,
          createPageRouteFiles,
        } = await setupTestProject(
          {
            frontend,
            backend: "hono",
            skip,
          },
          {
            frontend: {
              ssr: { renderMode },
              tanstack: { query: tsq ? true : false },
            },
          },
        );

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
            const endpoint = okRoutes.includes(name) ? "ok" : "fail";
            const template = tsq
              ? templates[`${frontend}IndexTsq` as never]
              : templates.index;
            return render(template, { name, endpoint });
          });
          await createPageRouteFiles([...routes], async ({ name }) => {
            if (name === "recover/crash") {
              return () => render(templates[`${frontend}Crash` as never]);
            }
            const endpoint = okRoutes.includes(name) ? "ok" : "fail";
            return () =>
              render(templates[`${frontend}Page${variant}` as never], {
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

        tests.push([
          "ok route renders loader data into #app server-side",
          async ({ expect }) => {
            const content = await serverHtml(
              project,
              sourceFolder,
              "recover/ok",
            );
            const $ = load(content);
            expect($("#app").text()).toContain(OK_MESSAGE);
          },
        ]);

        tests.push([
          "failed SSR fetch recovers to a CSR shell carrying the failure marker",
          async ({ expect }) => {
            const content = await serverHtml(
              project,
              sourceFolder,
              "recover/fail",
            );
            const $ = load(content);
            // On a failed SSR fetch the server serves the client template verbatim for CSR takeover,
            // writing a marker script the client reads to know the server punted.
            // The recovered shell does not carry the loader data.
            const scripts = $("script")
              .map((_, el) => $(el).html() ?? "")
              .get()
              .join("\n");
            expect(scripts).toMatch(/ssr failed/i);
            expect($("#app").text()).not.toContain(OK_MESSAGE);
          },
        ]);

        /**
         * A direct loader failure reaches the route's error file, so SSR keeps
         * its HTML. TanStack Query swallows a prefetch rejection: no error file
         * renders, and the conservative CSR fallback remains the right answer.
         * */
        if (!tsq) {
          tests.push([
            "failed SSR fetch with an error file renders it instead of the CSR shell",
            async ({ expect }) => {
              const content = await serverHtml(
                project,
                sourceFolder,
                "recover/handled",
              );
              const $ = load(content);
              const scripts = $("script")
                .map((_, el) => $(el).html() ?? "")
                .get()
                .join("\n");
              expect($('[data-error="handled"]').length).toBe(1);
              expect($("#app").text()).not.toContain(OK_MESSAGE);
              expect(scripts).not.toMatch(/ssr failed/i);
            },
          ]);
        }

        tests.push([
          "a page throwing while rendering leaves no unhandled rejection",
          async ({ expect }) => {
            const rejections: Array<unknown> = [];

            const onRejection = (reason: unknown) => {
              rejections.push(reason);
            };

            process.on("unhandledRejection", onRejection);

            try {
              const content = await serverHtml(
                project,
                sourceFolder,
                "recover/crash",
              );

              if (crashFailsRender.includes(frontend)) {
                const $ = load(content);
                const scripts = $("script")
                  .map((_, el) => $(el).html() ?? "")
                  .get()
                  .join("\n");
                expect(scripts).toMatch(/ssr failed/i);
              }

              // the loader is still pending when the page throws;
              // give it time to settle against the failed render
              await new Promise((resolve) => setTimeout(resolve, 500));

              expect(rejections).toEqual([]);
            } finally {
              process.off("unhandledRejection", onRejection);
            }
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
 * Raw server HTML - no browser, no hydration wait.
 * These assertions are purely about what the server returned for an SSR request.
 * On the recovered fail route the server responds 200 with the CSR shell,
 * so the default throw-on-error behavior is fine; retry is off.
 * The timeout leaves room for the first request to pull in a lazily imported fetch client.
 * */
const serverHtml = async (
  project: ProjectSettings,
  sourceFolder: SourceFolder,
  path: string,
) => {
  const base = sourceFolder.config.frontend?.base;

  if (!base) {
    throw new Error("frontend not configured");
  }

  return got(`http://${project.devHost + join(base, path)}`, {
    retry: { limit: 0 },
    timeout: { request: 5000 },
  }).text();
};
