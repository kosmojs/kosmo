import { posix } from "node:path";

import { svelte } from "@sveltejs/vite-plugin-svelte";
import { defaults, type ResolvedEntry } from "kosmojs";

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

  const deploySrcFiles = async (entries: Array<ResolvedEntry>) => {
    for (const resolvedEntry of entries) {
      const { kind, entry } = resolvedEntry;
      const customTemplate = await templateResolver(entry.name);
      if (kind === "pageError") {
        await deploySrcFile(
          createPageErrorPath(entry, "svelte"),
          customTemplate.error || templates.srcPagesError,
          { entry },
          { overwrite },
        );
      } else if (kind === "pageLayout") {
        await deploySrcFile(
          entry.fileFullpath,
          customTemplate.layout || templates.srcSamplesLayout,
          { entry },
          { overwrite },
        );
      } else if (["pageRoute", "pageFile"].includes(kind)) {
        await deploySrcFile(
          createPageFilePath(entry, "svelte"),
          entry.name === "index"
            ? templates.srcSamplesWelcome
            : customTemplate.page || templates.srcSamplesPage,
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
            customTemplate.index || templates.srcPagesRoute,
            { entry },
            { overwrite },
          );
        }
      }
    }
  };

  const deployLibFiles = async (entries: Array<ResolvedEntry>) => {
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
      await deployLibFile(createPath.libEntry(file), template, {
        files,
        layouts,
      });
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
        ["components/Link.svelte", templates.libComponentsLink],
        ["components/Link.ts", templates.libComponentsLinkModule],
        ["router.ts", templates.libRouter],
        ["env.d.ts", templates.libEnvD],
        ["csr/index.ts", templates.libCsr],
        ["ssr/index.ts", templates.libSsr],
        ["state.svelte.ts", templates.libStateSvelte],
        ["Layouts.svelte", templates.libLayouts],
        ["PageSchema.svelte", templates.libPageSchema],
        ["use.ts", templates.libUse],
        ["samples/styles.module.css", templates.libSamplesStyles],
        ["samples/welcome.svelte", templates.libSamplesWelcome],
        ["samples/page.svelte", templates.libSamplesPage],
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
        await deployLibFile(createPath.lib(file), template);
      }

      await deployLibFile(
        createPath.libPages("index.ts"),
        templates.libPagesIndex,
      );

      for (const [file, template] of [
        ["components/Link.svelte", templates.srcComponentsLink],
        ["app.svelte", templates.srcApp],
        ["router.ts", templates.srcRouter],
        ["pages/error.svelte", templates.srcPagesError],
      ] as const) {
        await deploySrcFile(
          createPath.src(file),
          template,
          { entryDir: defaults.entryDir, isRoot: true },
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
    },

    async watch(entries, event) {
      await deploySrcFiles(
        entries.filter(createWatchedPageRouteEntriesFilter(event, ["create"])),
      );
      await deployLibFiles(entries);
    },

    async build(entries) {
      await deploySrcFiles(entries);
      await deployLibFiles(entries);
    },

    virtualModules() {
      return frontend?.tanstack?.query
        ? [
            {
              // The tsq client must differ between the browser and the SSR bundle
              specifier: "virtual:kosmo/tsq-client",
              csr: renderLibTpl(templates.libQueryCSR),
              ssr: renderLibTpl(templates.libQuerySSR),
            },
          ]
        : [];
    },
  };
});
