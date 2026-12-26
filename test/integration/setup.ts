import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, posix, resolve } from "node:path";
import { styleText } from "node:util";

import crc from "crc/crc32";
import { createProject } from "create-kosmo";
import got, { type Method } from "got";
import { createJiti } from "jiti";
import {
  BACKENDS,
  DEFAULT_HOST,
  DEFAULT_PREVIEW_HOST,
  defaults,
  type FolderConfig,
  FRONTENDS,
  type ProjectSettings,
  type SourceFolder,
} from "kosmojs";
import { chromium, type Page } from "playwright";
import { inject, type ProvidedContext } from "vitest";

import { createSourceFolder } from "@kosmojs/cli";
import chassis from "@kosmojs/dev/chassis";
import { findFreePortRange, loadEnvFiles, pathResolver } from "@kosmojs/lib";

import { dependencies } from "../package.json";
import {
  contentPatternFor,
  createRoutePath,
  installDependencies,
  pkgsDir,
} from ".";

// Lazy: launched on first use, so browser-free suites (ssg, cli, backend)
// run without playwright binaries installed.
let browserInstance: Awaited<ReturnType<typeof chromium.launch>> | undefined;

const getBrowser = async () => {
  if (!browserInstance) {
    browserInstance = await chromium.launch({
      headless: process.env.DEBUG !== "browser",
    });
  }
  return browserInstance;
};

const httpClient = got.extend({
  retry: {
    limit: 0, // ✅ Fast failures in tests
  },
  timeout: {
    request: 5000, // Also set reasonable timeout
  },
});

// Vue's SFC compiler with TypeScript 7 cannot resolve imported props types yet;
// tests override the seeded root error page and Link wrapper with locally typed components.
export const vueErrorPageOverride = `<script setup lang="ts">
type PageErrorProps = {
  kind: "validation" | "fetch" | "http";
  error: { message?: string; status?: number };
  reset?: () => void;
  params?: Record<string, unknown>;
  query?: Record<string, unknown>;
};

const props = defineProps<PageErrorProps>();
</script>

<template>
  <main v-if="props.error.status === 404">
    <h1>404 - Not Found</h1>
    <a href="/">Back home</a>
  </main>
  <main v-else>
    <h1>Something went wrong</h1>
    <p v-text="props.error.message || 'Unknown error occurred'"></p>
    <button v-if="props.reset" type="button" @click="props.reset">
      Try again
    </button>
  </main>
</template>
`;

export const vueLinkOverride = `<script setup lang="ts" generic="T extends NavigationTarget">
import LinkComponent from "_/components/Link";
import type { NavigationTarget } from "_/core";

type Props = {
  to: T;
  query?: Record<string | number, unknown>;
  replace?: boolean;
  activeClass?: string;
  exactActiveClass?: string;
};

const props = defineProps<Props>();
const linkProps = props as Props;
</script>

<template>
  <LinkComponent v-bind="linkProps">
    <slot />
  </LinkComponent>
</template>
`;

export const setupTestProject = async (
  setup: {
    mode?: ProvidedContext["MODE"];
    frontend?: keyof typeof FRONTENDS | "random";
    backend?: keyof typeof BACKENDS | "random";
    // pins the folder base; picked at random from baseVariants when omitted
    base?: string;
    skip?: boolean;
    cacheDir?: string | undefined;
    /** Runs after the initial build, before any mode-specific server starts. */
    beforeServe?: (context: {
      createPath: ReturnType<typeof pathResolver>["createPath"];
    }) => Promise<void>;
  },
  folderConfig?: {
    frontend?: Omit<NonNullable<FolderConfig["frontend"]>, "stack" | "base">;
    backend?: Omit<NonNullable<FolderConfig["backend"]>, "stack" | "base">;
    validation?: FolderConfig["validation"];
  },
) => {
  const projectName = "app";
  const tempDir = await mkdtemp(resolve(tmpdir(), ".kosmojs-"));

  const { skip, mode = inject("MODE"), cacheDir } = setup;

  const backend =
    setup.backend === "random"
      ? pickRandomValue<never>(Object.keys(BACKENDS))
      : setup.backend ||
        (["ssr", "ssg"].includes(mode || "")
          ? pickRandomValue<never>(Object.keys(BACKENDS))
          : undefined);

  const frontend =
    setup.frontend === "random"
      ? pickRandomValue<never>(Object.keys(FRONTENDS))
      : setup.frontend;

  const baseVariants = [
    "/",
    ...(tempDir ? [tempDir] : []),
    ...(frontend ? [`/${frontend}`] : []),
  ];

  const {
    base = baseVariants[Math.floor(Math.random() * baseVariants.length)],
  } = setup;

  const sourceFolder: SourceFolder = {
    name: "test",
    config: {
      ...(frontend ? { frontend: { stack: frontend, base } } : {}),
      ...(backend
        ? { backend: { stack: backend, base: posix.join(base, "api") } }
        : {}),
    },
    engines: [],
    envSources: [],
  };

  const host = DEFAULT_HOST;
  const [port, previewPort] = await findFreePortRange(DEFAULT_HOST, 2);

  const project: ProjectSettings = {
    mode: "test",
    root: resolve(tempDir, projectName),
    sourceFolders: [sourceFolder],
    devHost: `${host}:${port}`,
    previewHost: `${DEFAULT_PREVIEW_HOST}:${previewPort}`,
    distDir: "dist",
  };

  const { createPath, createImport } = pathResolver(project, sourceFolder);

  const cleanup = async () => {
    await rm(tempDir, {
      recursive: true,
      force: true,
      /**
       * A project's own Vite dep optimizer can still be bundling when its server is closed -
       * Vite does not await an in-flight optimization run -
       * and its `deps_temp_*` directory is written as this removal walks the same tree.
       * A file appearing inside a directory being removed surfaces `ENOTEMPTY`;
       * retrying lets the optimizer finish and the removal succeed.
       * */
      maxRetries: 10,
      retryDelay: 100,
    });
  };

  /**
   * Adds the config and engines written to `src/kosmo.config.ts` to the scaffolded folder.
   * The source folder returned by `setupTestProject` is what was passed in - it has no engines yet,
   * so a build from it parses `.tsx` as TS and fails with `Unexpected JSX expression`.
   * */
  const resolveSourceFolder = async (
    folder: SourceFolder,
  ): Promise<SourceFolder> => {
    const jiti = createJiti(project.root);

    const { config, engines } = await jiti.import<
      Pick<SourceFolder, "config" | "engines">
    >(createPath.src("kosmo.config.ts"), { default: true });

    // read env files as the cli does, with the project's mode
    const envSources = await loadEnvFiles({
      root: project.root,
      name: folder.name,
      mode: project.mode,
      config,
    });

    return { ...folder, config, engines, envSources };
  };

  /**
   * Rebuilds the project after its sources change, without restarting servers.
   * Resolves each folder's config and engines first,
   * so callers can pass the scaffolded `sourceFolder` directly.
   * */
  const buildProject = async (folders: Array<SourceFolder>) => {
    const sourceFolders = [];

    for (const folder of folders) {
      sourceFolders.push(await resolveSourceFolder(folder));
    }

    await chassis("build", { ...project, sourceFolders });
  };

  const bootstrapProject = async (
    beforeBuild?: () => Promise<void>,
  ): Promise<() => Promise<void>> => {
    await cleanup();

    if (skip) {
      return cleanup;
    }

    await createProject(project.root, {
      ...project,
      dependencies: {
        mrmime: dependencies["mrmime"],
        kosmojs: `${pkgsDir}/kosmojs`,
      },
      devDependencies: {
        "@kosmojs/dev": `${pkgsDir}/dev`,
        "@kosmojs/cli": `${pkgsDir}/cli`,
        "@kosmojs/vitest": `${pkgsDir}/vitest`,
      },
    });

    await createSourceFolder(
      project.root,
      { name: sourceFolder.name, frontend, backend },
      {
        ...(cacheDir ? { cacheDir } : {}),
        ...(sourceFolder.config.frontend
          ? {
              frontend: {
                ...(folderConfig?.frontend as {}),
                base,
                // ssr mode keeps given ssr options, renderMode say; true would drop them
                ssr:
                  mode === "ssr"
                    ? typeof folderConfig?.frontend?.ssr === "object"
                      ? folderConfig.frontend.ssr
                      : true
                    : "ssr" in { ...folderConfig?.frontend }
                      ? (folderConfig?.frontend?.ssr as boolean)
                      : false,
                ssg:
                  mode === "ssg"
                    ? true
                    : "ssg" in { ...folderConfig?.frontend }
                      ? (folderConfig?.frontend?.ssg as boolean)
                      : false,
              },
            }
          : {}),
        ...(sourceFolder.config.backend
          ? {
              backend: {
                ...(folderConfig?.backend as {}),
                base: sourceFolder.config.backend.base,
              },
            }
          : {}),
        ...(folderConfig?.validation === undefined
          ? {}
          : { validation: folderConfig.validation }),
      },
    );

    await mkdir(createPath.api(), { recursive: true });

    await writeFile(
      createPath.api("server.ts"),
      `
        import { serve } from "${defaults.libPrefix}/api/factory";
        import app from "./app";
        export default () => serve(app, { host: "${host}", port: ${port} });
      `,
      "utf8",
    );

    if (frontend === "vue") {
      await writeFile(
        createPath.pages("error.vue"),
        vueErrorPageOverride,
        "utf8",
      );
      await writeFile(
        createPath.src("components/Link.vue"),
        vueLinkOverride,
        "utf8",
      );
    }

    await beforeBuild?.();

    await installDependencies(project.root);

    const sourceFolders = [await resolveSourceFolder(sourceFolder)];

    await chassis("build", { ...project, sourceFolders });

    await setup.beforeServe?.({ createPath });

    let teardown = async () => {};

    if (mode === "backend") {
      const { default: serve } = await import(
        createPath.distDir("api/server.js")
      );
      const server = await serve();
      teardown = () => server.close();
    } else if (mode === "ssr") {
      const { startServer } = await import(createPath.distDir("ssr/server.js"));
      const server = await startServer({ host, port });
      teardown = () => server.close();
    } else if (mode === "ssg") {
      const { startServer } = await import(createPath.distDir("../run.js"));
      const server = await startServer({ host, port });
      teardown = () => server.close();
    } else if (mode === "csr") {
      const { teardown: closeServers } = await chassis("serve", {
        ...project,
        sourceFolders,
      });
      teardown = () => closeServers();
    } else if (mode) {
      throw new Error(`Unknown mode ${mode}`);
    }

    return async () => {
      await teardown();
      await new Promise((resolve) => setTimeout(resolve, 100));
      await cleanup();
    };
  };

  const createApiRoutes = async (
    routes: Array<{ name: string }>,
    template:
      | string
      | ((route: { name: string }) => string | Promise<string>) = "",
  ) => {
    if (skip) {
      return;
    }

    for (const route of routes) {
      const content =
        typeof template === "function" //
          ? await template(route)
          : template;
      await mkdir(createPath.api(route.name), { recursive: true });
      await writeFile(createPath.api(route.name, "index.ts"), content, "utf8");
    }
  };

  const createApiRouteFile = async (
    name: string,
    file: "use",
    templateFactory?: ApiTemplateFactory,
  ) => {
    const filePath = createPath.api(name, `${file}.ts`);

    await mkdir(dirname(filePath), { recursive: true });

    const templateBuilder = templateFactory
      ? await templateFactory({ file, name })
      : () => "";

    await writeFile(filePath, templateBuilder());
  };

  const createApiRouteFiles = async (
    routes: Array<{ name: string; file: "use" }>,
    templateFactory?: ApiTemplateFactory,
  ) => {
    if (skip) {
      return;
    }
    for (const { name, file } of routes) {
      await createApiRouteFile(name, file, templateFactory);
    }
  };

  type PageTemplateFactory = (a: {
    name: string;
    file: "page" | "layout" | "error";
    cssFile: string;
    cssText: string;
  }) => Promise<() => string>;

  const createPageRouteFile = async (
    name: string,
    file: "page" | "layout" | "error",
    templateFactory?: PageTemplateFactory,
  ) => {
    const fileExt = frontend
      ? {
          solid: "tsx",
          react: "tsx",
          vue: "vue",
          svelte: "svelte",
          mdx: "mdx",
        }[frontend]
      : "ts";

    const cssFile = `assets/${name}/${file}.css`;
    const cssText = `[id="${crc(name + file)}"]{content:"${name}/${file}"}`;

    await mkdir(createPath.pages(name), { recursive: true });
    await mkdir(dirname(createPath.src(cssFile)), { recursive: true });

    await writeFile(createPath.src(cssFile), cssText, "utf8");

    const templateBuilder = templateFactory
      ? await templateFactory({
          file,
          name,
          cssFile: createImport.src([cssFile], { origin: "lib" }),
          cssText,
        })
      : () => "";

    await writeFile(
      createPath.pages(name, `${file}.${fileExt}`),
      templateBuilder(),
    );
  };

  type ApiTemplateFactory = (a: {
    name: string;
    file: string;
  }) => Promise<() => string>;

  const createPageRoutes = async (
    routes: Array<{ name: string }>,
    template:
      | string
      | ((route: { name: string }) => string | Promise<string>) = "",
  ) => {
    if (skip) {
      return;
    }

    for (const route of routes) {
      const content =
        typeof template === "function" //
          ? await template(route)
          : template;
      await mkdir(createPath.pages(route.name), { recursive: true });
      await writeFile(
        createPath.pages(route.name, "index.ts"),
        content,
        "utf8",
      );
    }
  };

  const createPageRouteFiles = async (
    routes: Array<{ name: string; file: "page" | "layout" | "error" }>,
    templateFactory?: PageTemplateFactory,
  ) => {
    if (skip) {
      return;
    }

    const created = new Set<string>();

    for (const { name, file } of routes) {
      // routes repeat a name once per params variant - one file each is enough;
      // index and layout of the same name are distinct files, so key on both
      const key = `${file}:${name}`;
      if (!created.has(key)) {
        await createPageRouteFile(name, file, templateFactory);
      }
      created.add(key);
    }
  };

  const withPageContent = async <
    T extends
      | string
      | [route: string, params?: Record<string, unknown> | undefined],
  >(
    pathSource: T,
    opts?: {
      headers?: Record<string, string> | undefined;
      cookies?: Record<string, string> | undefined;
      /** Do not throw on non-2xx responses; callers can inspect the page content and status. */
      throwHttpErrors?: boolean;
    },
  ) => {
    const base = sourceFolder.config.frontend?.base;

    if (!base) {
      throw new Error("frontend not configured");
    }

    const path = createRoutePath(base, pathSource);

    let maybeContent: string | undefined;

    // Only CSR needs a real browser - content renders client-side there.
    // SSR and SSG responses are complete HTML, asserted straight off the wire;
    // hydration behavior for SSR is covered by the CSR suite over the same fixtures.
    if (mode === "csr") {
      const browser = await getBrowser();

      const context = await browser.newContext({
        extraHTTPHeaders: { ...opts?.headers },
      });

      if (opts?.cookies) {
        await context.addCookies(
          Object.entries(opts.cookies).map(([name, value]) => ({
            name,
            value,
            url: `http://${project.devHost}`,
          })),
        );
      }

      const page = await context.newPage();

      const pageErrors: Array<string> = [];

      page.on("pageerror", (error) => {
        pageErrors.push(`[pageerror] ${error.message}`);
      });

      page.on("console", (msg) => {
        if (msg.type() === "error") {
          pageErrors.push(`[console.error] ${msg.text()}`);
        }
      });

      await page.goto(`http://${project.devHost + path}`);

      // Initial React Router loaders/lazy route components can still be pending
      // when the network goes idle before the app has mounted at all.
      await page.waitForFunction(() => {
        return (document.querySelector("#app")?.childElementCount ?? 0) > 0;
      });

      await page.waitForLoadState("networkidle");

      // A layout can commit while the page slot is still suspended
      // (for example while React resolves the page schema or lazy component).
      // Wait for the app DOM to settle before snapshotting.
      await page.waitForFunction(() => {
        return new Promise<boolean>((resolve) => {
          const app = document.querySelector("#app");

          if (!app || app.childElementCount === 0) {
            resolve(false);
            return;
          }

          let timer: number | undefined;
          let observer: MutationObserver;

          const finish = () => {
            observer.disconnect();
            resolve(true);
          };

          observer = new MutationObserver(() => {
            window.clearTimeout(timer);
            timer = window.setTimeout(finish, 100);
          });

          observer.observe(app, {
            childList: true,
            subtree: true,
            attributes: true,
            characterData: true,
          });

          timer = window.setTimeout(finish, 100);
        });
      });

      if (pageErrors.length) {
        console.error(
          [
            styleText(
              ["red", "italic"],
              `Browser reported ${pageErrors.length} error(s) at ${path}:`,
            ),
            ...new Set(pageErrors),
          ].join("\n"),
        );
      }

      maybeContent = await page.content();

      process.env.DEBUG === "browser" //
        ? await page.pause()
        : await page.close();
    } else {
      const cookie = Object.entries(opts?.cookies || {})
        .map(([name, value]) => `${name}=${value}`)
        .join("; ");

      maybeContent = await httpClient(`http://${project.devHost + path}`, {
        headers: {
          ...opts?.headers,
          ...(cookie ? { cookie } : {}),
        },
        ...(opts?.throwHttpErrors === undefined
          ? {}
          : { throwHttpErrors: opts.throwHttpErrors }),
      }).text();
    }

    const content = maybeContent
      ? maybeContent
          .replace(/>\n+/g, ">")
          .replace(/\s+data-hk="[^"]*"/g, "")
          .replace(/<!--\[-->|<!--\]-->/g, "")
          .replace(/<!--[\s\S]*?-->/g, "")
          .replace("<!--app-html-->", "")
          .trim()
      : "";

    return {
      path: path.replace(posix.join(base, "/"), ""),
      content,
      contentPattern: Array.isArray(pathSource)
        ? contentPatternFor(pathSource[0])
        : /========================/,
    };
  };

  /**
   * A browser page for interaction tests, in any mode - SSR pages hydrate in it.
   * `url` builds a frontend URL from a path relative to the folder base.
   * Page errors are collected, the page is closed once `run` settles.
   * */
  const withBrowserPage = async (
    run: (helpers: {
      page: Page;
      url: (path: string) => string;
      errors: Array<string>;
    }) => Promise<void>,
  ) => {
    const base = sourceFolder.config.frontend?.base;

    if (!base) {
      throw new Error("frontend not configured");
    }

    const browser = await getBrowser();
    const context = await browser.newContext();
    const page = await context.newPage();

    const errors: Array<string> = [];

    page.on("pageerror", (error) => {
      errors.push(`[pageerror] ${error.message}`);
    });

    page.on("console", (msg) => {
      if (msg.type() === "error") {
        errors.push(`[console.error] ${msg.text()}`);
      }
    });

    const url = (path: string) => {
      return `http://${project.devHost}${posix.join(base, path)}`;
    };

    try {
      await run({ page, url, errors });
    } finally {
      await context.close();
    }
  };

  const withPageResponse = async <
    T extends
      | string
      | [route: string, params?: Record<string, unknown> | undefined],
  >(
    pathSource: T,
    {
      method = "GET",
      searchParams,
      throwHttpErrors,
    }: {
      method?: Method;
      searchParams?: Record<string, string | number>;
      throwHttpErrors?: boolean;
    } = {},
  ) => {
    const base = sourceFolder.config.frontend?.base;

    if (!base) {
      throw new Error("frontend not configured");
    }

    const response = await httpClient(
      `http://${project.devHost + createRoutePath(base, pathSource)}`,
      {
        method,
        searchParams,
        ...(throwHttpErrors === undefined ? {} : { throwHttpErrors }),
      },
    );

    return { response };
  };

  const withApiResponse = async <
    T extends
      | string
      | [route: string, params?: Record<string, unknown> | undefined],
  >(
    pathSource: T,
    {
      method = "GET",
      searchParams,
      headers,
      json,
      form,
      timeout,
    }: {
      method?: Method;
      searchParams?: Record<string, string | number>;
      headers?: Record<string, string>;
      json?: unknown;
      form?: Record<string, string>;
      // per-request override of the harness's 5s default
      timeout?: number;
    } = {},
  ) => {
    const base = sourceFolder.config.backend?.base;

    if (!base) {
      throw new Error("backend not configured");
    }

    // error responses are returned for the test to inspect, not thrown
    const response = await httpClient(
      `http://${project.devHost + createRoutePath(base, pathSource)}`,
      {
        method,
        searchParams,
        headers: headers ?? {},
        ...(json === undefined ? {} : { json }),
        ...(form === undefined ? {} : { form }),
        ...(timeout === undefined ? {} : { timeout: { request: timeout } }),
        throwHttpErrors: false,
      },
    );

    return { response };
  };

  return {
    project,
    sourceFolder,
    bootstrapProject,
    buildProject,
    createApiRoutes,
    createApiRouteFiles,
    createPageRoutes,
    createPageRouteFiles,
    withPageContent,
    withPageResponse,
    withApiResponse,
    withBrowserPage,
  };
};

const pickRandomValue = <T>(values: Array<string>): T => {
  return values[Math.floor(Math.random() * values.length)] as T;
};
