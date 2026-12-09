import { resolve } from "node:path";

import {
  type ApiRoute,
  defaults,
  type PageRoute,
  type RequestValidationDefinition,
  type RequestValidationTarget,
  RequestValidationTargets,
  type ResolvedEntry,
  type ResponseValidationDefinition,
  type ValidationTarget,
} from "@kosmojs/core";
import {
  createAliasPatterns,
  defineEngineFactory,
  generateTsconfig,
  pathResolver,
  renderFactory,
  renderRouteTypeDefinitions,
  renderToFile,
  routeRenderHelpers,
  sortRoutes,
} from "@kosmojs/lib";

import * as templates from "./templates";

export default defineEngineFactory((projectSettings, sourceFolder) => {
  const { createPath, createImportHelpers } = pathResolver(
    projectSettings,
    sourceFolder,
  );

  const { frontend, backend, sidecar } = sourceFolder.config;

  const { renderToFile: deployLibFile } = renderFactory({
    helpers: {
      ...createImportHelpers({ origin: "lib" }),
      ...routeRenderHelpers(),
    },
  });

  const seed = async () => {
    // overwrite only if empty
    const overwrite = (c: string) => !c?.trim();

    const {
      kosmo = {},
      dependencies = {},
      devDependencies = {},
    } = await import(resolve(projectSettings.root, "package.json"), {
      with: { type: "json" },
    }).then((m) => m.default);

    // handle tsconfig files
    {
      const { distDir } = { ...defaults, ...projectSettings, ...kosmo };

      // deploy a root tsconfig file
      await renderToFile(
        resolve(projectSettings.root, "tsconfig.json"),
        JSON.stringify(
          {
            extends: `./${defaults.varDir}/${defaults.libDir}/tsconfig.json`,
            exclude: [
              `${(/^\.?\.?\//.test(distDir) ? distDir : `./${distDir}`).replace(/\/+$/, "")}/`,
              `./${defaults.srcDir}/`,
              // `var/lib/*/*` means anything at least two levels below `var/lib`,
              // i.e. the contents of `var/lib/<folder-name>/`;
              // while leaving files directly at `var/lib/` alone.
              // needed for `var/lib/*.d.ts` files to be included.
              `./${defaults.varDir}/${defaults.libDir}/*/*`,
              `./${defaults.varDir}/${defaults.viteCacheDir}/`,
              "./public/",
            ],
          },
          undefined,
          2,
        ),
        {},
        { overwrite },
      );

      // deploy a tsconfig file for root tsconfig to extend from
      await renderToFile(
        createPath.lib("../tsconfig.json"),
        JSON.stringify(
          generateTsconfig({ dependencies, devDependencies }),
          undefined,
          2,
        ),
        {},
      );

      // deploy a sourceFolder tsconfig file
      await renderToFile(
        createPath.src("tsconfig.json"),
        JSON.stringify(
          {
            extends: `../../${defaults.varDir}/${defaults.libDir}/${sourceFolder.name}/tsconfig.json`,
            exclude: ["./public/"],
          },
          undefined,
          2,
        ),
        {},
        { overwrite },
      );

      // deploy a tsconfig file for sourceFolder tsconfig to extend from
      const tsconfig = generateTsconfig(
        { dependencies, devDependencies },
        sourceFolder.name,
      );

      const compilerOptions: {
        jsx?: string;
        jsxImportSource?: string;
      } = {};

      const types = new Set<string>(tsconfig.compilerOptions.types || []);

      for (const { meta } of sourceFolder.engines) {
        if (meta.jsx) {
          compilerOptions.jsx = meta.jsx;
        }
        if (meta.jsxImportSource) {
          compilerOptions.jsxImportSource = meta.jsxImportSource;
        }
        for (const type of meta.types || []) {
          types.add(type);
        }
      }

      await renderToFile(
        createPath.lib("tsconfig.json"),
        JSON.stringify(
          {
            ...tsconfig,
            compilerOptions: {
              ...tsconfig.compilerOptions,
              ...compilerOptions,
              types: [...types.values()],
            },
          },
          undefined,
          2,
        ),
        {},
      );
    }

    // deploy .d.ts files
    for (const [file, template] of [
      ["env.d.ts", templates.libEnvD],
      ["global.d.ts", templates.libGlobalD],
    ]) {
      await renderToFile(createPath.lib(`../${file}`), template, {});
    }

    if (frontend) {
      // deploy default index.html file; engines may override as needed
      await renderToFile(
        createPath.src("index.html"),
        templates.srcIndex,
        { entryDir: defaults.entryDir },
        { overwrite },
      );
    }

    if (sidecar) {
      // seed sidecar files
      await renderToFile(
        createPath.lib("sidecar.ts"),
        templates.libSidecar,
        {},
      );

      for (const [file, template] of [
        ["entry.ts", templates.srcSidecarEntry],
        ["run.ts", templates.srcSidecarRun],
      ]) {
        await renderFactory({
          helpers: createImportHelpers({ origin: "src" }),
        }).renderToFile(createPath.sidecar(file), template, {}, { overwrite });
      }
    }

    for (const [file, template] of [
      ["config.ts", templates.libCoreConfig],
      ["ssr.ts", templates.libCoreSSR],
      ["ssr-store.ts", templates.libCoreSSRStore],
      ["index.ts", templates.libCoreIndex],
    ] as const) {
      await deployLibFile(createPath.libCore(file), template, {
        frontend,
        name: sourceFolder.name,
        base: JSON.stringify(frontend?.base ? frontend.base : "/"),
        backendBase: JSON.stringify(backend?.base ? backend.base : "/"),
        backendAliasPatterns: JSON.stringify(
          createAliasPatterns(backend?.alias),
        ),
      });
    }

    await generateLibFiles([], false);
  };

  const generateLibFiles = async (
    entries: Array<ResolvedEntry>,
    overwrite: boolean,
  ) => {
    const apiRoutes = entries
      .flatMap(({ kind, entry }) => {
        return kind === "apiRoute"
          ? [
              {
                ...entry,
                paramsTupleElements: createParamsTupleElements(entry),
              },
            ]
          : [];
      })
      .sort(sortRoutes);

    const pageRoutes = entries
      .flatMap(({ kind, entry }) => {
        return kind === "pageRoute"
          ? [
              {
                ...entry,
                paramsTupleElements: createParamsTupleElements(entry),
              },
            ]
          : [];
      })
      .sort(sortRoutes);

    const pageLayouts = entries
      .flatMap(({ kind, entry }) => {
        return kind === "pageLayout" ? [entry] : [];
      })
      .sort(sortRoutes);

    if (frontend) {
      /**
       * Error files are keyed by the route whose component failed.
       * Layouts get an entry too: a layout-only folder has no page route,
       * and a layout hook can throw on its own before the page renders.
       * Layout and page share a name when they sit in the same folder,
       * so the names are deduped before resolving the nearest error file.
       * */
      const errorPages = [
        ...new Set([
          ...pageRoutes.map((route) => route.name),
          ...pageLayouts.map((route) => route.name),
        ]),
      ].flatMap((name) => {
        const [errorFile] = entries
          .flatMap(({ kind, entry }) => {
            return kind === "pageError"
              ? name === entry.name || name.startsWith(`${entry.name}/`)
                ? [entry]
                : []
              : [];
          })
          .sort((a, b) => b.name.length - a.name.length);
        return errorFile ? [{ route: name, errorFile }] : [];
      });

      await deployLibFile(
        createPath.lib("pages:errors.ts"),
        templates.libPagesErrors,
        {
          errorPages: [
            ...new Map(
              errorPages.map(({ errorFile }) => [errorFile.id, errorFile]),
            ).values(),
          ],
          routes: errorPages.map(({ route, errorFile }) => {
            return { route, id: errorFile.id };
          }),
        },
        { overwrite },
      );

      await deployLibFile(
        createPath.lib("pages:types.ts"),
        templates.libPagesTypes,
        {
          routes: pageRoutes
            .map((route) => {
              return {
                ...route,
                query: route.validationDefinitions?.find((def) => {
                  return def.target === "query";
                }),
              };
            })
            .sort(sortRoutes),
        },
        { overwrite },
      );

      await deployLibFile(
        createPath.lib("pages:base.ts"),
        templates.libPagesBase,
        {},
      );

      await deployLibFile(
        createPath.lib("pages:modules.d.ts"),
        templates.libPagesModules,
        {
          routes: pageRoutes.map((route) => {
            return {
              ...route,
              text: renderRouteTypeDefinitions(route),
            };
          }),
        },
        { overwrite },
      );
    }

    if (backend) {
      await deployLibFile(
        createPath.lib("api:modules.d.ts"),
        templates.libApiModules,
        {
          routes: apiRoutes.map((route) => {
            return {
              ...route,
              text: renderRouteTypeDefinitions(route),
            };
          }),
        },
        { overwrite },
      );
    }

    await deployLibFile(
      createPath.libCore("routes.ts"),
      templates.libCoreRoutes,
      { apiRoutes, pageRoutes },
      { overwrite },
    );

    /**
     * Schemas follow the routes, not the folder config:
     * engine tests and direct `routesFactory` consumers scan a fixture with `config: {}`,
     * and its API routes still need their per-route `schemas.ts` files.
     * */
    if (backend || frontend || entries.length) {
      await generateSchemas(entries);
    }
  };

  const generateSchemas = async (entries: Array<ResolvedEntry>) => {
    const pageRoutes = entries.flatMap(({ kind, entry }) => {
      if (kind !== "pageRoute") {
        return [];
      }

      const hasParams = entry.pathTokens.some((e) => e.kind === "param")
        ? entry.params.resolvedType
        : false;

      const [query] = entry.validationDefinitions
        ? entry.validationDefinitions.flatMap((def) => {
            return def.target === "query"
              ? def.schema.resolvedType
                ? [def]
                : []
              : [];
          })
        : [undefined];

      return hasParams || query
        ? [
            {
              name: entry.name,
              paramsSchema: hasParams
                ? JSON.stringify(entry?.params?.resolvedType?.jsonSchema)
                : undefined,
              paramsNumeric: JSON.stringify(
                entry.params.resolvedType?.numericProperties ?? [],
              ),
              paramsArray: JSON.stringify(
                entry.params.schema
                  .filter((param) => param.kind === "splat")
                  .map((param) => param.name),
              ),
              querySchema: query?.schema.resolvedType
                ? JSON.stringify(query.schema.resolvedType.jsonSchema)
                : undefined,
              queryNumeric: JSON.stringify(
                query?.schema.resolvedType?.numericProperties ?? [],
              ),
              queryBoolean: JSON.stringify(
                query?.schema.resolvedType?.booleanProperties ?? [],
              ),
            },
          ]
        : [];
    });

    await deployLibFile(
      createPath.lib("pages:schemas.ts"),
      templates.libPagesSchemas,
      { pageRoutes },
    );

    for (const { kind, entry } of entries) {
      if (kind === "apiRoute") {
        const resolvedTypes = [
          entry.params,
          ...entry.validationDefinitions.flatMap((def) => {
            return def.target === "response"
              ? (def.variants as never)
              : [def.schema];
          }),
        ].flatMap(({ resolvedType }) => {
          return resolvedType ? [resolvedType] : [];
        });

        const requestSchemas: Array<{
          target: RequestValidationTarget;
          methods: Array<{
            route: string;
            method: string;
            target: RequestValidationTarget;
            schema: RequestValidationDefinition["schema"];
            runtimeValidation?: string;
            customErrors?: string;
          }>;
        }> = (
          [
            ...new Set(
              entry.validationDefinitions.flatMap(({ target }) => {
                return Object.keys(RequestValidationTargets).includes(target)
                  ? [target]
                  : [];
              }),
            ),
          ] as Array<RequestValidationTarget>
        ).map((target) => {
          return {
            target,
            methods: entry.methods.flatMap((method) => {
              const def = entry.validationDefinitions.find((e) => {
                return e.method === method ? e.target === target : false;
              }) as RequestValidationDefinition;
              return def
                ? [
                    {
                      route: entry.name,
                      method,
                      target,
                      schema: def.schema,
                      ...(def.runtimeValidation === undefined
                        ? {}
                        : {
                            runtimeValidation: JSON.stringify(
                              def.runtimeValidation,
                            ),
                          }),
                      ...(def.customErrors === undefined
                        ? {}
                        : {
                            customErrors: JSON.stringify(def.customErrors),
                          }),
                    },
                  ]
                : [];
            }),
          };
        });

        const responseSchemas: Array<{
          method: string;
          variants: Array<
            ResponseValidationDefinition["variants"][number] & {
              route: string;
              target: ValidationTarget;
              runtimeValidation?: string;
              customErrors?: string;
            }
          >;
        }> = entry.methods.flatMap((method) => {
          const def = entry.validationDefinitions.find((e) => {
            return e.method === method ? e.target === "response" : false;
          }) as ResponseValidationDefinition;
          return def
            ? [
                {
                  method,
                  variants: def.variants.map((variant) => {
                    return {
                      route: entry.name,
                      target: "response",
                      ...variant,
                      ...(def.runtimeValidation === undefined
                        ? {}
                        : {
                            runtimeValidation: JSON.stringify(
                              def.runtimeValidation,
                            ),
                          }),
                      ...(def.customErrors === undefined
                        ? {}
                        : { customErrors: JSON.stringify(def.customErrors) }),
                    };
                  }),
                },
              ]
            : [];
        });

        await deployLibFile(
          createPath.libApi(entry.name, "schemas.ts"),
          templates.libApiSchemas,
          {
            route: entry,
            resolvedTypes: resolvedTypes.map(({ name, jsonSchema }) => {
              return { name, jsonSchema: JSON.stringify(jsonSchema) };
            }),
            requestSchemas,
            responseSchemas,
          },
        );
      }
    }
  };

  return {
    seed,
    watch: (entries) => generateLibFiles(entries, true),
    build: (entries) => generateLibFiles(entries, true),
    virtualModules() {
      const { createImport } = pathResolver(projectSettings, sourceFolder);
      return [
        {
          specifier: "virtual:kosmo/backend-app",
          csr: "export default undefined;",
          ssr: backend
            ? `export { default } from "${createImport.api(["app"], { origin: "lib" })}";`
            : "export default undefined;",
        },
        {
          // The transport must differ between the browser and the SSR bundle
          specifier: "virtual:kosmo/fetch-transport",
          // `undefined` on the client, so fetch clients fall back to global fetch
          csr: "export default undefined;",
          // an in-process dispatch into the backend app on the server
          ssr: `export { default } from "${createImport.lib(["fetch/transport"], { origin: "lib" })}";`,
        },
      ];
    },
  };
});

const createParamsTupleElements = ({ params }: ApiRoute | PageRoute) => {
  return params.schema.map((p, i) => {
    let suffix = "";

    if (p.kind === "optional") {
      suffix = "?";
    } else if (p.kind === "splat") {
      /**
       * Optional unless a required param follows,
       * which a tuple cannot place after an optional element.
       * Specifically targeting the mixed segments like `products/{...path}.[ext]`
       * where `path` param is followed by `ext` - a required param.
       * */
      const requiredAfter = params.schema
        .slice(i + 1)
        .some((e) => e.kind === "required");

      suffix = requiredAfter ? "" : "?";
    }

    return { name: p.const, suffix };
  });
};
