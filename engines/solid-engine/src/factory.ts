import vitePlugin from "vite-plugin-solid";

import { defaults, type ResolvedEntry } from "@kosmojs/core";
import {
  createPageErrorPath,
  createPageFilePath,
  createTemplateResolver,
  createWatchedPageRouteEntriesFilter,
  defineEngineFactory,
  nestedRoutesFactory,
  pathResolver,
  renderFactory,
  routeRenderHelpers,
} from "@kosmojs/lib";

import { randomCongratMessage, traverseFactory } from "./base";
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
    partials: {
      routePartial: templates.libEntryRoutePartial,
    },
  });

  const { renderToFile: deploySrcFile } = renderFactory({
    helpers: createImportHelpers({ origin: "src" }),
  });

  const entriesTraverser = traverseFactory();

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
          createPageErrorPath(entry, "tsx"),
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
          createPageFilePath(entry, "tsx"),
          entry.name === "index"
            ? templates.srcPageSamplesWelcome
            : customTemplate.page || templates.srcPageSamplesPage,
          {
            entry,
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

    const pageEntries = entries.flatMap(({ kind, entry }) => {
      return kind === "pageFile"
        ? [entry]
        : kind === "pageLayout"
          ? [{ ...entry, id: `${entry.id}_layout` }]
          : [];
    });

    const nestedRoutes = entriesTraverser(nestedRoutesFactory(pageEntries));

    for (const [file, template] of [
      ["client.ts", templates.libEntryClient],
      ["server.ts", templates.libEntryServer],
    ]) {
      await deployLibFile(
        createPath.libEntry(file),
        template,
        {
          pageEntries,
          nestedRoutes,
        },
        { overwrite },
      );
    }

    await deployLibFile(
      createPath.lib("router.tsx"),
      templates.libRouter,
      {},
      { overwrite },
    );
  };

  return {
    viteConfig() {
      const defaultPlugin = () => {
        return vitePlugin({
          ...(sourceFolder.engines.some((e) => e.meta.slot === "ssr")
            ? {
                ssr: true,
                solid: { hydratable: true },
              }
            : {}),
        });
      };

      const { plugin = defaultPlugin() } =
        typeof sourceFolder.config.frontend?.stack === "object"
          ? sourceFolder.config.frontend.stack
          : {};

      return {
        oxc: { jsx: { importSource: "solid-js" } },
        plugins: [plugin],
      };
    },

    async seed() {
      // deploy global lib files that does not change on routes updates
      for (const [file, template] of [
        ["base.ts", templates.libBase],
        ["env.d.ts", templates.libEnvD],
        ["PageError.tsx", templates.libPageError],
        ["use.ts", templates.libUse],
        ["unwrap.ts", templates.libUnwrap],
        ["pageSamples/styles.module.css", templates.libPageSamplesStyles],
        ["pageSamples/welcome.tsx", templates.libPageSamplesWelcome],
        ["pageSamples/page.tsx", templates.libPageSamplesPage],
        ["pageSamples/404.tsx", templates.libPageSamples404],
        ...(frontend?.tanstack?.query
          ? [
              ["app.tsx", templates.libAppTsq],
              ["query.ts", templates.libQuery],
            ]
          : [
              ["app.tsx", templates.libApp],
              ["query.ts", "/** tanstack query disabled */"],
            ]),
      ]) {
        await deployLibFile(createPath.lib(file), template, {});
      }

      // deploy global src files that does not change on routes updates
      for (const [file, template] of [
        ["pages/404.tsx", templates.srcPageSamples404],
        ["components/Link.tsx", templates.srcComponentsLink],
        ["app.tsx", templates.srcApp],
        ["router.ts", templates.srcRouter],
      ]) {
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

      // Always regenerate index files to keep router in sync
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
