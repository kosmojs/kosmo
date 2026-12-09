import crc from "crc/crc32";

import {
  type ApiRoute,
  join,
  type ResolvedEntry,
  type RouteEntry,
} from "@kosmojs/core";
import {
  createPathPattern,
  createTemplateResolver,
  createWatchedApiRouteEntriesFilter,
  defineEngineFactory,
  pathResolver,
  pathTokensFactory,
  renderFactory,
  routeRenderHelpers,
  sortRoutes,
} from "@kosmojs/lib";

import * as templates from "./templates";

export default defineEngineFactory((projectSettings, sourceFolder) => {
  const { backend } = sourceFolder.config;
  const { createPath, createImportHelpers } = pathResolver(
    projectSettings,
    sourceFolder,
  );

  const cascadingState = (ids: Array<string>): string => {
    if (ids.length === 0) {
      return "{}";
    }
    if (ids.length === 1) {
      return ids[0];
    }
    return `Override<${ids[0]}, ${cascadingState(ids.slice(1))}>`;
  };

  const { renderToFile: deployLibFile } = renderFactory({
    helpers: {
      ...createImportHelpers({ origin: "lib" }),
      ...routeRenderHelpers(),
      paramsDefaults({ params }: ApiRoute) {
        const elements = params.schema.map(() => "unknown?");
        return `[${elements.join(", ")}]`;
      },
      paramsMappings({ params }: ApiRoute) {
        const elements = params.schema.map(({ name, kind }) => {
          return `["${name}", unknown, ${kind === "required" ? "true" : "false"}]`;
        });
        return `[${elements.join(", ")}]`;
      },
      cascadingState({
        cascadingMiddleware,
      }: ApiRoute & {
        cascadingMiddleware: Array<RouteEntry>;
      }) {
        return cascadingState(cascadingMiddleware.map(({ id }) => `UseT${id}`));
      },
    },
  });

  const { renderToFile: deploySrcFile } = renderFactory({
    helpers: createImportHelpers({ origin: "src" }),
  });

  // by default, write only to blank files
  const overwrite = (content: string) => content?.trim().length === 0;

  const templateResolver = createTemplateResolver(
    projectSettings,
    sourceFolder,
    "backend",
  );

  const generateSrcFiles = async (entries: Array<ResolvedEntry>) => {
    for (const resolvedEntry of entries) {
      const { kind, entry } = resolvedEntry;
      const customTemplate = await templateResolver(entry.name);
      if (kind === "apiRoute") {
        await deploySrcFile(
          createPath.api(entry.file),
          customTemplate.index || templates.srcRouteIndex,
          { route: entry },
          { overwrite },
        );
      } else if (kind === "apiUse") {
        await deploySrcFile(
          createPath.api(entry.file),
          customTemplate.use || templates.srcRouteUse,
          {},
          { overwrite },
        );
      }
    }
  };

  const generateLibFiles = async (
    entries: Array<ResolvedEntry>,
    overwrite: boolean,
  ) => {
    const cascadingMiddleware = entries.flatMap(({ kind, entry }) => {
      return kind === "apiUse" ? [entry] : [];
    });

    const routesAndAliases = entries
      .flatMap(({ kind, entry }) => {
        if (kind !== "apiRoute") {
          return [];
        }

        const pathVariations = entry.name
          .split("/")
          .reduce<Array<string>>((acc, segment) => {
            const prev = acc[acc.length - 1];
            acc.push(prev ? join(prev, segment) : segment);
            return acc;
          }, []);

        const baseRoute = {
          ...entry,
          basename: entry.name,
          path: entry.pathPattern,
          cascadingMiddleware: cascadingMiddleware.flatMap((e) => {
            return pathVariations.some((path) => e.name === path) ? [e] : [];
          }),
        };

        const aliases = Object.entries({ ...backend?.alias }).flatMap(
          ([url, routeName]) => {
            const pathTokens = pathTokensFactory(url);
            return routeName === entry.name
              ? [
                  {
                    ...baseRoute,
                    name: url,
                    basename: entry.name,
                    id: `${baseRoute.id}_${crc(url)}`,
                    alias: join("/", createPathPattern(pathTokens)),
                    aliasPattern: createPathPattern(pathTokens),
                    pathTokens,
                  },
                ]
              : [];
          },
        );

        return [baseRoute, ...aliases];
      })
      .sort(sortRoutes);

    for (const [file, template] of [
      ["@api/routes.ts", templates.libApiRoutes],
    ]) {
      await deployLibFile(
        createPath.lib(file),
        template,
        {
          routes: routesAndAliases,
          cascadingMiddleware,
          validationEnabled: sourceFolder.config.validation ? true : false,
        },
        { overwrite },
      );
    }
  };

  return {
    async seed() {
      // deploy global lib files that does not change on routes updates
      for (const [file, template] of [
        ["api.ts", templates.libApi],
        ["api:factory.ts", templates.libApiFactory],
        ["api:dev.ts", templates.libApiDev],
        ["@api/app.ts", templates.libApiApp],
        ["@api/compose.ts", templates.libApiCompose],
        ["@api/errors.ts", templates.libApiErrors],
        ["@api/listener.ts", templates.libApiListener],
        ["@api/parsers.ts", templates.libApiParsers],
        ["@api/router.ts", templates.libApiRouter],
        ["@api/server.ts", templates.libApiServer],
      ]) {
        await deployLibFile(createPath.lib(file), template, {});
      }

      // deploy global src files that does not change on routes updates
      for (const [file, template] of [
        ["app.ts", templates.srcApp],
        ["dev.ts", templates.srcDev],
        ["errors.ts", templates.srcErrors],
        ["server.ts", templates.srcServer],
        ["use.ts", templates.srcUse],
        ["env.d.ts", templates.srcEnv],
      ]) {
        await deploySrcFile(createPath.api(file), template, {}, { overwrite });
      }

      await generateLibFiles([], false);
    },

    async watch(entries, event) {
      // fill src files with proper content.
      // always generateSrcFiles before generateLibFiles.
      await generateSrcFiles(
        entries.filter(createWatchedApiRouteEntriesFilter(event, ["create"])),
      );

      await generateLibFiles(entries, true);
    },

    async build(entries) {
      await generateSrcFiles(entries);
      await generateLibFiles(entries, true);
    },
  };
});
