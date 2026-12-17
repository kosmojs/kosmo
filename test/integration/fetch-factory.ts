import { mkdir } from "node:fs/promises";

import { load } from "cheerio";
import crc from "crc/crc32";
import { BACKENDS, type FRONTENDS } from "kosmojs";
import { inject, type TestFunction } from "vitest";

import { pathResolver, render, renderToFile } from "@kosmojs/lib";

import { payloadMap, routes } from "./@fixtures/fetch/routes";
import * as templates from "./@fixtures/fetch/templates";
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

export const createTestGroups = (opt: {
  frontend: keyof typeof FRONTENDS;
  backends?: Array<keyof typeof BACKENDS>;
  renderModes?: Array<"string" | "stream">;
  tsqModes?: Array<boolean>;
  routes?: Array<keyof typeof routes>;
  skip?: boolean;
}) => {
  const testGroups: Array<TestGroup> = [];

  const { frontend } = opt;

  const renderModes =
    mode === "ssr" //
      ? opt?.renderModes || ["string", "stream"]
      : [undefined];

  const tsqModes = opt.tsqModes || [false, true];

  for (const backend of opt?.backends || Object.keys(BACKENDS)) {
    for (const renderMode of renderModes) {
      for (const tsq of tsqModes) {
        if (renderMode === "stream") {
          // mdx has no stream path, and svelte/server exposes only render() -
          // the svelte engine is string-only SSR (serverRenderFactory<false>)
          if (["mdx", "svelte"].includes(frontend)) {
            continue;
          }
        }

        if (tsq) {
          // no tanstack query on mdx
          if (frontend === "mdx") {
            continue;
          }
        }

        const tests: Array<TestEntry> = [];

        const createHarness = async () => {
          const {
            project,
            sourceFolder,
            bootstrapProject,
            createApiRoutes,
            createPageRoutes,
            createPageRouteFiles,
            withPageContent,
          } = await setupTestProject(
            {
              mode,
              backend: backend as never,
              frontend: frontend as never,
              ...(opt?.skip ? { skip: opt.skip } : {}),
            },
            {
              frontend: {
                ...(renderMode ? { ssr: { renderMode } } : {}),
                tanstack: { query: tsq ? true : false },
              },
            },
          );

          const teardown = await bootstrapProject(async () => {
            const { createPath } = pathResolver(project, sourceFolder);

            await mkdir(createPath.lib(), { recursive: true });

            await renderToFile(
              createPath.lib("@testUtils.ts"),
              templates.testUtils,
              {},
            );

            await createApiRoutes(
              Object.keys(routes).map((name) => ({ name })),
              ({ name }) => {
                return renderApiFile(backend as never, name as never);
              },
            );

            for (const [
              route,
              {
                params: paramsEntries = [[]],
                headers,
                cookies,
                ...payloadEntries
              },
            ] of Object.entries(payloadMap)) {
              if (opt?.skip) {
                continue;
              }

              if (opt?.routes && !opt.routes.includes(route as never)) {
                continue;
              }

              for (const params of paramsEntries) {
                for (const [method, payloads] of Object.entries(
                  payloadEntries,
                )) {
                  for (const payload of payloads) {
                    const path = [
                      route.replace(/[^\w]/g, "_"),
                      method,
                      ...params.flatMap((p) => (Array.isArray(p) ? p : [p])),
                      // params too: [] and [[]] flatten to the same segments
                      crc(route + JSON.stringify([params, payload])),
                    ].join("/");

                    const fileData = {
                      frontend: frontend as never,
                      tsq,
                      route: route as never,
                      path,
                      method,
                      params: JSON.stringify(params),
                      headers,
                      payload,
                    };

                    await createPageRoutes([{ name: path }], () => {
                      return renderIndexFile(fileData);
                    });

                    await createPageRouteFiles(
                      [{ name: path, file: "page" }],
                      async () => {
                        return () => renderPageFile(fileData);
                      },
                    );

                    tests.push([
                      `[${mode}] ${path}`,
                      createTestRunner({
                        withPageContent,
                        path,
                        params: params as never,
                        headers,
                        cookies,
                        payload,
                      }),
                    ]);
                  }
                }
              }
            }
          });

          return { tests, teardown };
        };

        testGroups.push({
          name: [backend, frontend, renderMode, tsq ? "tsq" : ""]
            .filter(Boolean)
            .join(":"),
          createHarness,
        });
      }
    }
  }

  return testGroups;
};

const createTestRunner = ({
  withPageContent,
  path,
  params,
  headers,
  cookies,
  payload,
}: {
  withPageContent: Awaited<
    ReturnType<typeof setupTestProject>
  >["withPageContent"];
  path: string;
  params: Array<string | Array<string>>;
  headers?: Record<string, string> | undefined;
  cookies?: Record<string, string> | undefined;
  payload: Record<string, unknown>;
}): TestFunction => {
  return async ({ expect }) => {
    const { content } = await withPageContent(path, {
      headers,
      cookies,
    });

    const $ = load(content);

    if (process.env.DEBUG) {
      console.log([$("#app").html()]);
    }

    const {
      //
      requestOrigin,
      ...response
    } = JSON.parse($("#page-data").html() ?? "");

    expect(requestOrigin, JSON.stringify(requestOrigin, undefined, 2)).toEqual(
      "route",
    );

    // the server reports a splat with no segments as absent
    const expectedParams = params.filter((param) => {
      return !Array.isArray(param) || param.length > 0;
    });

    expect(
      Object.values(response.params),
      JSON.stringify([params, response.params], undefined, 2),
    ).toEqual(expectedParams);

    if (headers) {
      expect(
        response.headers,
        JSON.stringify([headers, response.headers], undefined, 2),
      ).toMatchObject(headers);
    }

    if (cookies) {
      expect(
        response.cookies,
        JSON.stringify([cookies, response.cookies], undefined, 2),
      ).toMatchObject(cookies);
    }

    for (const [target, targetPayload] of Object.entries(payload)) {
      if (response[target].type === "Buffer") {
        expect(
          Buffer.from(response[target]),
          JSON.stringify([targetPayload, response[target]], undefined, 2),
        ).toEqual(Buffer.from(targetPayload as never));
      } else if (target === "form") {
        for (const entry of targetPayload as Array<object>) {
          for (const prop of Object.keys(entry)) {
            expect(
              response[target],
              JSON.stringify([prop, response[target]], undefined, 2),
            ).toHaveProperty(prop);
          }
        }
      } else {
        expect(
          response[target],
          JSON.stringify([targetPayload, response[target]], undefined, 2),
        ).toEqual(targetPayload as never);
      }
    }
  };
};

const renderApiFile = (
  backend: keyof typeof BACKENDS,
  route: keyof typeof routes,
) => {
  const { paramsRefinements, ...definitions } = {
    paramsRefinements: [],
    ...routes[route],
  };
  return render(templates[backend], {
    name: route,
    paramsRefinements,
    definitions: Object.entries(definitions).map(([method, type]) => ({
      method,
      type,
    })),
  });
};

type PageFileData = {
  frontend: keyof typeof FRONTENDS;
  tsq: boolean;
  route: keyof typeof routes;
  path: string;
  method: string;
  params: string;
  headers: Record<string, unknown> | undefined;
  payload: Record<string, unknown>;
};

const renderFileContext = (data: PageFileData) => {
  const payload = Object.entries(data.payload).map(([key, val]) => {
    if (key === "form") {
      const [a1, a2] = (val as Array<unknown>).map((e) => JSON.stringify(e));
      return { key, val: `formDataFactory(${a1}, ${a2})` };
    }
    return { key, val: JSON.stringify(val) };
  });

  return {
    ...data,
    name: data.path,
    payload: [
      ...payload,
      {
        key: "headers",
        val: JSON.stringify({
          ...data.headers,
          "x-request-origin": "route",
        }),
      },
    ],
    loaderHash: crc(
      JSON.stringify({
        route: data.route,
        path: data.path,
        method: data.method,
        params: data.params,
        headers: data.headers,
        payload: data.payload,
      }),
    ),
  };
};

const renderIndexFile = (data: PageFileData) => {
  const template = data.tsq ? `${data.frontend}IndexTsq` : "index";
  return render(templates[template as never], renderFileContext(data));
};

const renderPageFile = (data: PageFileData) => {
  const template = data.tsq
    ? `${data.frontend}PageTsq`
    : `${data.frontend}Page`;
  return render(templates[template as never], renderFileContext(data));
};
