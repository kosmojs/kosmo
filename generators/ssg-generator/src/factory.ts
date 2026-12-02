import { access, constants, cp, mkdir, rm, writeFile } from "node:fs/promises";
import { dirname, join, relative, resolve } from "node:path";
import { styleText } from "node:util";

import { build } from "vite";

import type { FetchApp, PageRoute, ResolvedEntry } from "@kosmojs/core";
import { routeRenderHelpers } from "@kosmojs/core/generators";
import {
  defineGeneratorFactory,
  mergeConfigs,
  pathExists,
  pathResolver,
  renderFactory,
  sortRoutes,
  spinnerFactory,
  vitePluginsFactory,
} from "@kosmojs/lib";

import * as templates from "./templates";

export default defineGeneratorFactory((projectSettings, sourceFolder) => {
  const { mode } = projectSettings;
  const { frontend } = sourceFolder.config;

  const { createPath, createImportHelpers } = pathResolver(
    projectSettings,
    sourceFolder,
  );

  const { renderToFile: deployLibFile } = renderFactory({
    helpers: {
      ...createImportHelpers({ origin: "lib" }),
      ...routeRenderHelpers(),
      serializeParams(route: PageRoute) {
        return JSON.stringify({ schema: route.params.schema });
      },
    },
  });

  // the routes table imports every page module, whatever the framework -
  // ssg.ts reads `staticParams` off each one at build time
  const generateRoutes = async (entries: Array<ResolvedEntry>) => {
    const routes = entries
      .flatMap(({ kind, entry }) => {
        return kind === "pageRoute" ? [entry] : [];
      })
      .sort(sortRoutes);

    const files = entries.flatMap(({ kind, entry }) => {
      return kind === "pageFile" ? [entry] : [];
    });

    await deployLibFile(
      createPath.lib("ssg:routes.ts"),
      templates.libSsgRoutes,
      {
        routes,
        files,
      },
    );
  };

  return {
    async seed() {
      await deployLibFile(createPath.lib("ssg.ts"), templates.libSsg, {});
    },

    async watch(entries) {
      await generateRoutes(entries);
    },

    async build(entries) {
      await generateRoutes(entries);
    },

    async postBuild() {
      if (!frontend) {
        // no frontend generator, nothing to build
        return;
      }

      const dir = createPath.distDir("ssg");

      const ssrServerPath = resolve(dir, "../ssr/server.js");

      const ssrServerExists = await access(ssrServerPath, constants.F_OK).then(
        () => true,
        () => false,
      );

      if (!ssrServerExists) {
        console.error();
        console.error(
          styleText(
            "red",
            `❗Please set frontend.ssr to true in ${sourceFolder.name}/kosmo.config.ts`,
          ),
        );
        console.error("  SSG can not run without SSR server");
        console.error();
        return;
      }

      const spinner = spinnerFactory(`${sourceFolder.name}: SSG`);

      spinner.append("preparing...");

      // The SSR server module, used without a server: createApp returns a hono app,
      // and app.fetch runs the full request cycle in-process -
      // no port, no listener, no loopback round-trip.
      // Loaders already take the in-process transport, so nothing in a render needs a socket.
      const { createApp } = (await import(ssrServerPath)) as {
        createApp: (
          errorHandler: (error: Error & { url: string }) => void,
        ) => Promise<FetchApp>;
      };

      spinner.append("bundling routes...");

      const vitePlugins = vitePluginsFactory(projectSettings, sourceFolder);

      await build(
        mergeConfigs(
          // user config - lowest priority
          frontend.viteConfig,
          // generators configs - higher priority
          ...sourceFolder.generators.map(({ factory }) => {
            return factory(projectSettings, sourceFolder).viteConfig?.({
              kind: "frontend",
              command: "build",
            });
          }),
          // main config - highest priority
          {
            mode,
            root: createPath.lib(),
            appType: "custom",
            plugins: [
              vitePlugins.nodePrefix(),
              vitePlugins.tsconfigPaths(),
              // routes bundle, not the SSR graph - client variants apply
              vitePlugins.virtualModules({ kind: "csr", command: "build" }),
              // it is loading frontend routes, thus frontend env
              vitePlugins.envProvider("frontend"),
            ],
            resolve: {
              conditions: ["node"],
            },
            build: {
              ssr: createPath.lib("ssg.ts"),
              target: "esnext",
              sourcemap: false,
              emptyOutDir: true,
              rolldownOptions: {
                output: {
                  dir,
                  entryFileNames: "routes.js",
                  format: "esm",
                },
              },
            },
          },
        ),
      );

      try {
        const routes: Array<string> = await import(join(dir, "routes.js")).then(
          (e) => e.default,
        );

        // Rendered pages buffered by path; nothing touches the disk until every route rendered -
        // the output either materializes complete or not at all.
        const pages = new Map<string, { html: string } | { error: string }>();

        const app = await createApp((error) => {
          pages.set(new URL(error.url).pathname, { error: error.message });
        });

        for (const [i, route] of routes.entries()) {
          spinner.append(`[ ${i + 1} of ${routes.length} ] ${route}`);
          // Routes carry the base for fetching; the output tree is rooted at <base>,
          // same as vite's client build - deploy the folder at <base> on the host and the html,
          // assets/ and public files line up.
          try {
            const html = await fetchRoute(app, route);
            // A string-mode failure responds with the CSR shell and a 200 -
            // the render already reported it through the error handler above,
            // and that entry must not be overwritten by the shell html.
            if (!pages.has(route)) {
              pages.set(route, { html });
            }
          } catch (error) {
            if (!pages.has(route)) {
              pages.set(route, { error: String(error) });
            }
          }
        }

        const failed = [...pages.entries()].flatMap(([route, status]) => {
          return "error" in status ? [[route, status.error]] : [];
        });

        if (failed.length) {
          spinner.failed();
          // A quietly skipped route would ship an incomplete static site;
          // surface every broken route at once and fail the build.
          throw new Error(
            [
              `SSG: failed rendering ${failed.length} route(s):`,
              ...failed.map(([route, error]) => `  ${route} - ${error}`),
            ].join("\n"),
          );
        }

        // The routes bundle build emptied the output dir (vite derives outDir from the rolldown output dir),
        // so statics land only now, alongside the rendered pages.
        await cp(resolve(dir, "../ssr/assets"), join(dir, "assets"), {
          recursive: true,
        });

        // same for public dir
        const publicDir = resolve(dir, "../ssr/public");

        if (await pathExists(publicDir)) {
          await cp(publicDir, dir, { recursive: true });
        }

        for (const [route, page] of pages) {
          if ("html" in page) {
            const file = join(
              dir,
              relative(frontend.base, route),
              "index.html",
            );
            await mkdir(dirname(file), { recursive: true });
            await writeFile(file, page.html, "utf8");
          }
        }

        spinner.succeed("done ✨");
      } finally {
        await rm(`${dir}/routes.js`);
      }
    },
  };
});

const fetchRoute = async (app: FetchApp, path: string): Promise<string> => {
  // the host is a placeholder - hono only needs an absolute URL to parse;
  // the request never leaves the process
  const res = await app.fetch(new Request(`http://localhost${path}`));
  if (!res.ok) {
    // catching non-render errors, they never land into into errorHandler passed to createApp
    throw new Error(`app responded with ${res.status}`);
  }
  return res.text();
};
