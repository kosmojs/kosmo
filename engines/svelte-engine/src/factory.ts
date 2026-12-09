import { posix } from "node:path";

import { svelte } from "@sveltejs/vite-plugin-svelte";

import { defaults, type ResolvedEntry } from "@kosmojs/core";
import {
  createPageErrorPath,
  createPageFilePath,
  createTemplateResolver,
  createWatchedPageRouteEntriesFilter,
  defineEngineFactory,
  pathResolver,
  renderFactory,
  routeRenderHelpers,
  sortRoutes,
  sortRoutesForResolution,
} from "@kosmojs/lib";

import { randomCongratMessage } from "./base";
import * as templates from "./templates";

export default defineEngineFactory((projectSettings, sourceFolder) => {
  const { frontend } = sourceFolder.config;

  const { createPath, createImportHelpers } = pathResolver(
    projectSettings,
    sourceFolder,
  );

  const { render: renderLibTpl, renderToFile: deployLibFile } = renderFactory({
    helpers: {
      ...createImportHelpers({ origin: "lib" }),
      ...routeRenderHelpers(),
    },
  });

  const { renderToFile: deploySrcFile } = renderFactory({
    helpers: createImportHelpers({ origin: "src" }),
  });

  const overwrite = (content: string) => !content?.trim().length;

  const templateResolver = createTemplateResolver(
    projectSettings,
    sourceFolder,
    "frontend",
  );

  const generateSrcFiles = async (entries: Array<ResolvedEntry>) => {
    for (const resolvedEntry of entries) {
      const { kind, entry } = resolvedEntry;
      const customTemplate = await templateResolver(entry.name);
      if (kind === "pageError") {
        await deploySrcFile(
          createPageErrorPath(entry, "svelte"),
          customTemplate.error || templates.srcPageError,
          { entry },
          { overwrite },
        );
      } else if (kind === "pageLayout") {
        await deploySrcFile(
          entry.fileFullpath,
          customTemplate.layout || templates.srcPageSamplesLayout,
          { entry },
          { overwrite },
        );
      } else if (["pageRoute", "pageFile"].includes(kind)) {
        await deploySrcFile(
          createPageFilePath(entry, "svelte"),
          entry.name === "index"
            ? templates.srcPageSamplesWelcome
            : customTemplate.page || templates.srcPageSamplesPage,
          {
            entry,
            title: entry.name.replace(/\{([^}]+)\}/g, "$1"),
            message: randomCongratMessage(),
          },
          { overwrite },
        );
        if (kind === "pageRoute") {
          await deploySrcFile(
            entry.fileFullpath,
            customTemplate.index || templates.srcPageRoute,
            { entry },
            { overwrite },
          );
        }
      }
    }
  };

  const generateLibFiles = async (
    entries: Array<ResolvedEntry>,
    overwrite: boolean,
  ) => {
    // defineRoute for the index.ts of page routes
    await deployLibFile(
      createPath.lib("pages.ts"),
      templates.libPages,
      {},
      { overwrite },
    );

    const routes = entries.flatMap(({ kind, entry }) => {
      return kind === "pageRoute" ? [entry] : [];
    });

    const layouts = entries.flatMap(({ kind, entry }) => {
      return kind === "pageLayout" ? [entry] : [];
    });

    const files = entries
      .flatMap(({ kind, entry }) => {
        if (kind === "pageFile") {
          const { name, file } = entry;
          return [
            {
              ...entry,
              layouts: layouts
                .flatMap((e) => {
                  return e.name === name ||
                    file.startsWith(posix.join(e.name, "/"))
                    ? [e]
                    : [];
                })
                .sort(sortRoutes),
            },
          ];
        }
        return [];
      })
      .sort(sortRoutesForResolution);

    for (const [file, template] of [
      ["client.ts", templates.libEntryClient],
      ["server.ts", templates.libEntryServer],
    ]) {
      await deployLibFile(
        createPath.libEntry(file),
        template,
        {
          files,
          layouts,
        },
        { overwrite },
      );
    }

    for (const [file, template] of [
      //
      ["router.ts", templates.libRouter],
    ]) {
      await deployLibFile(
        createPath.lib(file),
        template,
        { routes },
        { overwrite },
      );
    }
  };

  return {
    viteConfig() {
      const defaultPlugin = () => svelte();

      const { plugin = defaultPlugin() } =
        typeof sourceFolder.config.frontend?.stack === "object"
          ? sourceFolder.config.frontend.stack
          : {};

      return {
        plugins: [plugin],
      };
    },

    async seed() {
      // deploy global lib files that does not change when routes updates
      for (const [file, template] of [
        ["base.ts", templates.libBase],
        ["env.d.ts", templates.libEnvD],
        ["state.svelte.ts", templates.libStateSvelte],
        ["Layouts.svelte", templates.libLayouts],
        ["use.ts", templates.libUse],
        ["pageSamples/styles.module.css", templates.libPageSamplesStyles],
        ["pageSamples/welcome.svelte", templates.libPageSamplesWelcome],
        ["pageSamples/page.svelte", templates.libPageSamplesPage],
        ["pageSamples/404.svelte", templates.libPageSamples404],
        ...(frontend?.tanstack?.query
          ? [
              ["app/app.svelte", templates.libApp],
              ["app/app-tsq.svelte", templates.libAppTsq],
              [
                "app/index.ts",
                `export { default as AppProvider } from "./app-tsq.svelte";`,
              ],
              ["query.ts", templates.libQuery],
            ]
          : [
              ["app/app.svelte", templates.libApp],
              ["app/app-tsq.svelte", "/** tanstack query disabled */"],
              [
                "app/index.ts",
                `export { default as AppProvider } from "./app.svelte";`,
              ],
              ["query.ts", "/** tanstack query disabled */"],
            ]),
      ]) {
        await deployLibFile(createPath.lib(file), template, {});
      }

      // deploy global src files that does not change when routes updates
      for (const [file, template] of [
        ["pages/404.svelte", templates.srcPageSamples404],
        ["components/Link.svelte", templates.srcComponentsLink],
        ["app.svelte", templates.srcApp],
        ["router.ts", templates.srcRouter],
      ] as const) {
        await deploySrcFile(
          createPath.src(file),
          template,
          { entryDir: defaults.entryDir },
          { overwrite },
        );
      }

      for (const [file, template] of [
        ["client.ts", templates.srcEntryClient],
        ["server.ts", templates.srcEntryServer],
      ]) {
        await deploySrcFile(
          createPath.entry(file),
          template,
          {},
          { overwrite },
        );
      }

      await generateLibFiles([], false);
    },

    async watch(entries, event) {
      // fill empty src files with proper content.
      // always generateSrcFiles before generateLibFiles.
      await generateSrcFiles(
        entries.filter(createWatchedPageRouteEntriesFilter(event, ["create"])),
      );

      await generateLibFiles(entries, true);
    },

    async build(entries) {
      await generateSrcFiles(entries);
      await generateLibFiles(entries, true);
    },

    virtualModules() {
      return frontend?.tanstack?.query
        ? [
            {
              // The tsq client must differ between the browser and the SSR bundle
              specifier: "virtual:kosmo/tsq-client",
              csr: renderLibTpl(templates.libQueryCSR, {}),
              ssr: renderLibTpl(templates.libQuerySSR, {}),
            },
          ]
        : [];
    },
  };
});
