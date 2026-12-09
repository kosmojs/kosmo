import { posix } from "node:path";

import vitePlugin from "@mdx-js/rollup";
import frontmatterPlugin from "remark-frontmatter";
import mdxFrontmatterPlugin from "remark-mdx-frontmatter";

import { defaults, type PageRoute, type ResolvedEntry } from "@kosmojs/core";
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
import builtinPlugins from "./plugins";
import * as templates from "./templates";

export default defineEngineFactory((projectSettings, sourceFolder) => {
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
          createPageErrorPath(entry, "mdx"),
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
          createPageFilePath(entry, "mdx"),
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
        { files, layouts },
        { overwrite },
      );
    }

    for (const [file, template] of [["router.ts", templates.libRouter]]) {
      await deployLibFile(
        createPath.lib(file),
        template,
        { routes },
        { overwrite },
      );
    }
  };

  return {
    viteConfig({ command }) {
      const defaultPlugin = () => {
        return vitePlugin({
          jsxImportSource: "preact",
          providerImportSource: "@mdx-js/preact",
          remarkPlugins: [frontmatterPlugin, mdxFrontmatterPlugin],
        });
      };

      const { plugin = defaultPlugin() } =
        typeof sourceFolder.config.frontend?.stack === "object"
          ? sourceFolder.config.frontend.stack
          : {};

      return {
        oxc: { jsx: { runtime: "automatic", importSource: "preact" } },
        // MDX compiles to imports of these, invisible to the dependency scan
        // until a page using them is requested; discovered that late,
        // they get optimized a second time and the page runs two Preact copies
        // until Vite reloads it - hooks then fail with no current component
        optimizeDeps: {
          include: [
            "preact",
            "preact/hooks",
            "preact/jsx-runtime",
            "@mdx-js/preact",
          ],
        },
        plugins: [plugin, ...builtinPlugins(sourceFolder, command)],
      };
    },

    async seed() {
      // deploy global lib files that does not change when routes updates
      for (const [file, template] of [
        ["app.ts", templates.libApp],
        ["base.ts", templates.libBase],
        ["env.d.ts", templates.libEnvD],
        ["use.ts", templates.libUse],
        ["pageSamples/styles.module.css", templates.libPageSamplesStyles],
        ["pageSamples/welcome.tsx", templates.libPageSamplesWelcome],
        ["pageSamples/page.tsx", templates.libPageSamplesPage],
        ["pageSamples/404.tsx", templates.libPageSamples404],
      ]) {
        await deployLibFile(createPath.lib(file), template, {});
      }

      // deploy global src files that does not change when routes updates
      for (const [file, template] of [
        ["pages/404.mdx", templates.srcPageSamples404],
        ["components/Link.tsx", templates.srcComponentsLink],
        ["components/mdx.ts", templates.srcComponentsMdx],
        ["app.mdx", templates.srcApp],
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
  };
});
