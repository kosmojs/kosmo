import { dirname, relative, resolve } from "node:path";
import { styleText } from "node:util";

import crc from "crc/crc32";
import {
  type ApiRoute,
  defaults,
  type PageRoute,
  type PathTokenParamPart,
  type ProjectSettings,
  type RouteEntry,
  type SourceFolder,
  type TypeboxOptions,
  type ValidationDefinition,
} from "kosmojs";
import { lookup } from "mrmime";

import { astFactory } from "../ast";
import { pathResolver } from "../paths";
import {
  extractTypesFromValidationDefinitions,
  type ResolverSignature,
  renderRouteTypeDefinitions,
} from "./base";
import { cacheFactory } from "./cache";

export const resolverFactory = (
  projectSettings: ProjectSettings,
  sourceFolder: SourceFolder,
): Record<
  | "pageErrorResolver"
  | "pageFileResolver"
  | "pageLayoutResolver"
  | "pageRouteResolver"
  | "apiUseResolver"
  | "apiRouteResolver",
  (entry: RouteEntry) => ResolverSignature
> => {
  const { engines } = sourceFolder;

  const { refineTypeName = defaults.refineTypeName } =
    typeof sourceFolder.config.validation === "object"
      ? ({ ...sourceFolder.config.validation } as TypeboxOptions)
      : {};

  const resolveTypes = engines.some(({ meta }) => meta.resolveTypes);

  const {
    //
    typeResolverFactory,
    resolvePageSignature,
    resolveRouteSignature,
  } = astFactory();

  const typeResolver = typeResolverFactory(projectSettings, sourceFolder, {
    refineTypeName,
  });

  const resolveImportPath = (path: string, relPath: Array<string>) => {
    return /^\.\.?\//.test(path)
      ? [
          defaults.appPrefix,
          defaults.srcDir,
          sourceFolder.name,
          ...relPath,
        ].join("/")
      : path;
  };

  const { createPath } = pathResolver(projectSettings, sourceFolder);

  const cacheDir = sourceFolder.config.cacheDir
    ? createPath.src(sourceFolder.config.cacheDir)
    : undefined;

  return {
    pageFileResolver(entry) {
      const { name } = entry;

      const handler: ResolverSignature["handler"] = async () => {
        return {
          kind: "pageFile",
          entry,
        };
      };

      return { name, handler };
    },

    pageLayoutResolver(entry) {
      const { name } = entry;

      const handler: ResolverSignature["handler"] = async () => {
        return {
          kind: "pageLayout",
          entry,
        };
      };

      return { name, handler };
    },

    pageErrorResolver(entry) {
      const { name } = entry;

      const handler: ResolverSignature["handler"] = async () => {
        return {
          kind: "pageError",
          entry,
        };
      };

      return { name, handler };
    },

    pageRouteResolver(entry) {
      const {
        //
        id,
        name,
        folder,
        file,
        fileFullpath,
        pathTokens,
        pathPattern,
      } = entry;

      const handler: ResolverSignature["handler"] = async () => {
        const paramsSchema = pathTokens.flatMap((e) => {
          return e.parts.flatMap((p) => {
            return p.type === "param" ? [p] : [];
          });
        });

        const cacheStore = cacheDir
          ? cacheFactory<"pages">({
              projectRoot: projectSettings.root,
              cacheDir: resolve(cacheDir, "pages"),
              route: { id, file, fileFullpath },
              extraContext: { resolveTypes },
            })
          : undefined;

        let cache = cacheStore
          ? await cacheStore.get({ validate: true })
          : undefined;

        if (!cache) {
          const signature = (() => {
            try {
              return resolvePageSignature(
                { id, name, fileFullpath },
                {
                  importPathResolver(path) {
                    return resolveImportPath(path, [
                      defaults.pagesDir,
                      dirname(file),
                      path,
                    ]);
                  },
                },
              );
            } catch (error) {
              // a file mid-edit; it resolves again once it parses
              console.warn(
                styleText(["bold", "red"], "✗ Failed parsing page route"),
              );
              console.warn(`  ${(error as Error).message}`);
              console.warn();
              return undefined;
            }
          })();

          const {
            typeDeclarations = [],
            paramsRefinements = [],
            validationDefinitions = [],
            loaderType,
          } = { ...signature };

          const paramsId = ["ParamsTPage", crc(name)].join("");

          const params: PageRoute["params"] = {
            id: paramsId,
            schema: paramsSchema,
            refinements: paramsRefinements,
            resolvedType: undefined,
          };

          const typesFileContent = renderRouteTypeDefinitions<PageRoute>({
            params,
            typeDeclarations,
            validationDefinitions,
            loaderType,
          });

          const { resolvedTypes, referencedFiles } = typeResolver.resolveTypes(
            {
              // pure informational; file name used to pick the syntax type
              file: "__virtual_types.ts",
              source: typesFileContent,
              route: name,
            },
            {
              names: [
                paramsId,
                ...validationDefinitions.map((def) => def.schema.id),
              ],
              evaluate: resolveTypes,
              closedTypes: [],
            },
          );

          params.resolvedType = resolvedTypes?.find((e) => {
            return e.name === paramsId;
          });

          const cacheInit = {
            // placeholder hashes; if cacheFactory given,
            // they are replaced by persistCache
            hash: 0,
            referencedFiles: Object.fromEntries(
              referencedFiles.map((file) => [
                relative(projectSettings.root, file),
                0,
              ]),
            ),
            // real values
            params,
            typeDeclarations,
            validationDefinitions: validationDefinitions.map((def) => {
              return {
                ...def,
                schema: {
                  ...def.schema,
                  resolvedType: resolvedTypes?.find((e) => {
                    return e.name === def.schema.id;
                  }),
                },
              };
            }),
            loaderType,
          };

          cache = cacheStore
            ? await cacheStore.set({ ...cacheInit, referencedFiles })
            : cacheInit;
        }

        const pageRoute: PageRoute = {
          id,
          name,
          folder,
          file,
          fileFullpath,
          pathTokens,
          pathPattern,
          params: cache.params,
          typeDeclarations: cache.typeDeclarations || [],
          validationDefinitions: cache.validationDefinitions || [],
          loaderType: cache?.loaderType,
          referencedFiles: Object.keys(cache.referencedFiles).map(
            // expand referenced files path,
            // they are stored as relative in cache
            (e) => resolve(projectSettings.root, e),
          ),
        };

        return {
          kind: "pageRoute",
          entry: pageRoute,
        };
      };

      return { name, handler };
    },

    apiUseResolver(entry) {
      const { name } = entry;

      const handler: ResolverSignature["handler"] = async () => {
        return {
          kind: "apiUse",
          entry,
        };
      };

      return { name, handler };
    },

    apiRouteResolver(entry) {
      const {
        id,
        name,
        file,
        folder,
        fileFullpath,
        pathTokens,
        pathPattern,
        honoPattern,
        h3Pattern,
      } = entry;

      const handler: ResolverSignature["handler"] = async () => {
        const paramsSchema: Array<PathTokenParamPart> = pathTokens.flatMap(
          (e) => {
            return e.parts.flatMap((p) => {
              return p.type === "param" ? [p] : [];
            });
          },
        );

        const optionalParams = paramsSchema.length
          ? paramsSchema.filter((e) => e.kind === "required").length === 0
          : true;

        const cacheStore = cacheDir
          ? cacheFactory<"api">({
              projectRoot: projectSettings.root,
              cacheDir: resolve(cacheDir, "api"),
              route: { id, file, fileFullpath },
              extraContext: { resolveTypes },
            })
          : undefined;

        let cache = cacheStore
          ? await cacheStore.get({ validate: true })
          : undefined;

        if (!cache) {
          const signature = (() => {
            try {
              return resolveRouteSignature(
                { id, name, fileFullpath },
                {
                  importPathResolver(path) {
                    return resolveImportPath(path, [
                      defaults.apiDir,
                      dirname(file),
                      path,
                    ]);
                  },
                },
              );
            } catch (error) {
              // a file mid-edit; it resolves again once it parses
              console.warn(
                styleText(["bold", "red"], "✗ Failed parsing API route"),
              );
              console.warn(`  ${(error as Error).message}`);
              console.warn();
              return undefined;
            }
          })();

          const {
            typeDeclarations = [],
            paramsRefinements = [],
            methods = [],
            validationDefinitions = [],
          } = { ...signature };

          const validationTypes = extractTypesFromValidationDefinitions(
            validationDefinitions,
          );

          const params: ApiRoute["params"] = {
            id: ["ParamsT", crc(name)].join(""),
            schema: paramsSchema,
            refinements: paramsRefinements,
            resolvedType: undefined,
          };

          const typesFileContent = renderRouteTypeDefinitions<ApiRoute>({
            params,
            typeDeclarations,
            validationDefinitions,
          });

          const { resolvedTypes, referencedFiles } = typeResolver.resolveTypes(
            {
              // pure informational; file name used to pick the syntax type
              file: "__virtual_types.ts",
              source: typesFileContent,
              route: name,
            },
            {
              names: [params.id, ...validationTypes.map(({ id }) => id)],
              evaluate: resolveTypes,
              // reject undeclared properties
              closedTypes: validationDefinitions.flatMap((def) => {
                if (def.target === "response") {
                  return def.variants.map(({ id }) => id);
                }
                return def.target === "json" || def.target === "form"
                  ? [def.schema.id]
                  : [];
              }),
            },
          );

          params.resolvedType = resolvedTypes?.find(
            (e) => e.name === params.id,
          );

          const cacheInit = {
            // placeholder hashes; if cacheFactory given,
            // they are replaced by persistCache
            hash: 0,
            referencedFiles: Object.fromEntries(
              referencedFiles.map((file) => [
                relative(projectSettings.root, file),
                0,
              ]),
            ),
            // real values
            params,
            methods,
            typeDeclarations,
            validationDefinitions: validationDefinitions.map((def) => {
              return {
                ...def,
                ...(def.target === "response"
                  ? {
                      variants: def.variants.map((variant) => {
                        return {
                          ...variant,
                          resolvedType: resolvedTypes?.find(
                            (e) => e.name === variant.id,
                          ),
                        };
                      }),
                    }
                  : {
                      schema: {
                        ...def.schema,
                        resolvedType: resolvedTypes?.find(
                          (e) => e.name === def.schema.id,
                        ),
                      },
                    }),
              };
            }),
          };

          cache = cacheStore
            ? await cacheStore.set({ ...cacheInit, referencedFiles })
            : cacheInit;
        }

        const validationDefinitions = cache.validationDefinitions.flatMap(
          (def) => {
            let augmentedDef: ValidationDefinition | undefined = def;

            if (def.target === "response") {
              augmentedDef = {
                ...def,
                variants: def.variants.flatMap((variant, i) => {
                  if (typeof variant.contentType !== "string") {
                    return [variant];
                  }

                  if (variant.contentType.includes("/")) {
                    return [variant];
                  }

                  const contentType = lookup(variant.contentType);

                  if (!contentType) {
                    console.warn(
                      styleText(
                        ["bold", "red"],
                        "✗ Failed resolving Response Content Type",
                      ),
                    );
                    console.warn(
                      `  Invalid value provided for mime-types lookup - ${variant.contentType}`,
                    );
                    console.warn(
                      styleText(
                        ["cyan"],
                        `  Response variant #${i} excluded from route schemas`,
                      ),
                    );
                    console.warn(`  Route: ${name}; Method: ${def.method}`);
                    console.warn();
                    return [];
                  }

                  return [{ ...variant, contentType }];
                }),
              };
            } else if (def.contentType && !def.contentType.includes("/")) {
              const contentType = lookup(def.contentType);
              if (!contentType) {
                console.warn(
                  styleText(
                    ["bold", "red"],
                    "✗ Failed resolving Response Content Type",
                  ),
                );
                console.warn(
                  `  Invalid value provided for mime-types lookup - ${def.contentType}`,
                );
                console.warn(`  Route: ${name}; Method: ${def.method}`);
                console.warn();
              } else {
                augmentedDef = { ...def, contentType };
              }
            }

            return augmentedDef ? [augmentedDef] : [];
          },
        );

        const entry: ApiRoute = {
          id,
          name,
          pathTokens,
          pathPattern,
          honoPattern,
          h3Pattern,
          params: cache.params,
          optionalParams,
          folder,
          file,
          fileFullpath,
          methods: cache.methods,
          typeDeclarations: cache.typeDeclarations,
          validationDefinitions,
          referencedFiles: Object.keys(cache.referencedFiles).map(
            // expand referenced files path,
            // they are stored as relative in cache
            (e) => resolve(projectSettings.root, e),
          ),
        };

        return {
          kind: "apiRoute",
          entry,
        };
      };

      return { name, handler };
    },
  };
};
