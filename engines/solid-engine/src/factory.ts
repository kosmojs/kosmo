import solidPlugin from "@solidjs/vite-plugin";
import { defaults, type ResolvedEntry } from "kosmojs";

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

  const deploySrcFiles = async (entries: Array<ResolvedEntry>) => {
    for (const resolvedEntry of entries) {
      const { kind, entry } = resolvedEntry;
      const customTemplate = await templateResolver(entry.name);
      if (kind === "pageError") {
        await deploySrcFile(
          createPageErrorPath(entry, "tsx"),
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
          createPageFilePath(entry, "tsx"),
          entry.name === "index"
            ? templates.srcSamplesWelcome
            : customTemplate.page || templates.srcSamplesPage,
          {
            entry,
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
    const pageEntries = entries.flatMap(({ kind, entry }) => {
      return kind === "pageFile"
        ? [entry]
        : kind === "pageLayout"
          ? [{ ...entry, id: `${entry.id}_layout`, layout: true }]
          : [];
    });

    const nestedRoutes = entriesTraverser(nestedRoutesFactory(pageEntries));

    for (const [file, template] of [
      ["client.ts", templates.libEntryClient],
      ["server.ts", templates.libEntryServer],
    ]) {
      await deployLibFile(createPath.libEntry(file), template, {
        pageEntries,
        nestedRoutes,
      });
    }
  };

  return {
    viteConfig() {
      const defaultPlugin = () => {
        return solidPlugin({
          ...(sourceFolder.engines.some((e) => e.meta.slot === "ssr")
            ? { ssr: true }
            : {}),
        });
      };

      const { plugin = defaultPlugin() } =
        typeof sourceFolder.config.frontend?.stack === "object"
          ? sourceFolder.config.frontend.stack
          : {};

      return {
        oxc: { jsx: { importSource: "@solidjs/web" } },
        plugins: [plugin],
      };
    },

    async seed() {
      // deploy global lib files that does not change on routes updates
      for (const [file, template] of [
        ["base.ts", templates.libBase],
        ["components/Link.tsx", templates.libComponentsLink],
        ["router.tsx", templates.libRouter],
        ["env.d.ts", templates.libEnvD],
        ["PageData.tsx", templates.libPageData],
        ["PageError.tsx", templates.libPageError],
        ["PageSchema.tsx", templates.libPageSchema],
        ["use.ts", templates.libUse],
        ["unwrap.ts", templates.libUnwrap],
        ["csr/index.ts", templates.libCsr],
        ["ssr/index.ts", templates.libSsr],
        ["samples/styles.module.css", templates.libSamplesStyles],
        ["samples/welcome.tsx", templates.libSamplesWelcome],
        ["samples/page.tsx", templates.libSamplesPage],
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
        await deployLibFile(createPath.lib(file), template);
      }

      await deployLibFile(
        createPath.libPages("index.ts"),
        templates.libPagesIndex,
      );

      // deploy global src files that does not change on routes updates
      for (const [file, template] of [
        ["components/Link.tsx", templates.srcComponentsLink],
        ["app.tsx", templates.srcApp],
        ["router.ts", templates.srcRouter],
        ["pages/error.tsx", templates.srcPagesError],
      ]) {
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
