import { glob, rm } from "node:fs/promises";

import {
  type ApiRoute,
  type ProjectSettings,
  type RequestValidationDefinition,
  type RequestValidationTarget,
  RequestValidationTargets,
  type ResolvedEntry,
  type ResolvedTypeSignature,
  type ResponseValidationDefinition,
  type SourceFolder,
  type ValidationTarget,
} from "kosmojs";
import { HTTPMethods } from "kosmojs/fetch";

import { createRouteEntry, pathResolver, renderFactory } from "@kosmojs/lib";

import * as templates from "./templates";

export const createAssetsFactory = (
  projectSettings: ProjectSettings,
  sourceFolder: SourceFolder,
) => {
  const { createPath, createImportHelpers } = pathResolver(
    projectSettings,
    sourceFolder,
  );

  const { renderToFile: deployLibFile } = renderFactory({
    helpers: createImportHelpers({ origin: "lib" }),
  });

  return {
    deployAssets: async (entries: Array<ResolvedEntry>) => {
      const apiRouteSchemas = (route: ApiRoute) => {
        const paramsSchema = route.params.resolvedType
          ? JSON.stringify(route.params.resolvedType.jsonSchema)
          : undefined;

        const requestSchemas: Array<{
          target: RequestValidationTarget;
          methods: Array<{
            method: string;
            schema: string;
            runtimeValidation?: string;
            customErrors?: string;
          }>;
        }> = (
          [
            ...new Set(
              route.validationDefinitions.flatMap(({ target }) => {
                return Object.keys(RequestValidationTargets).includes(target)
                  ? [target]
                  : [];
              }),
            ),
          ] as Array<RequestValidationTarget>
        ).map((target) => {
          return {
            target,
            methods: route.methods.flatMap((method) => {
              const def = route.validationDefinitions.find((e) => {
                return e.method === method ? e.target === target : false;
              }) as RequestValidationDefinition | undefined;
              return def?.schema.resolvedType
                ? [
                    {
                      method,
                      schema: JSON.stringify(
                        def.schema.resolvedType.jsonSchema,
                      ),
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
              bodySchema?: string;
              runtimeValidation?: string;
              customErrors?: string;
            }
          >;
        }> = route.methods.flatMap((method) => {
          const def = route.validationDefinitions.find((e) => {
            return e.method === method ? e.target === "response" : false;
          }) as ResponseValidationDefinition | undefined;
          return def
            ? [
                {
                  method,
                  target: "response",
                  variants: def.variants.map((variant) => {
                    return {
                      ...variant,
                      ...(variant.resolvedType
                        ? {
                            bodySchema: JSON.stringify(
                              variant.resolvedType.jsonSchema,
                            ),
                          }
                        : {}),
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

        return paramsSchema || requestSchemas.length || responseSchemas.length
          ? {
              paramsSchema,
              requestSchemas,
              responseSchemas,
            }
          : undefined;
      };

      const fetchClient = (entry: ApiRoute) => {
        const validationTypes: Array<{
          id: string;
          target: ValidationTarget;
          method: string;
          resolvedType: ResolvedTypeSignature | undefined;
        }> = [];

        for (const def of entry.validationDefinitions) {
          if (def.target === "response") {
            for (const { id, status, body, resolvedType } of def.variants) {
              if (!body || Math.floor(status / 100) !== 2) {
                // only consider 2xx body types.
                // providing non-2xx types to fetch clients is meaningless/confusing.
                continue;
              }
              validationTypes.push({
                id,
                target: def.target,
                method: def.method,
                resolvedType,
              });
            }
          } else {
            const { id, resolvedType } = def.schema;
            validationTypes.push({
              id,
              target: def.target,
              method: def.method,
              resolvedType,
            });
          }
        }

        const supportedMethods = Object.keys(HTTPMethods);

        const routeMethods = entry.methods.flatMap((method) => {
          if (!supportedMethods.includes(method)) {
            return [];
          }
          const payloadTypes = validationTypes.filter((e) => {
            return e.method === method
              ? ![
                  // skip these targets, validated on server only
                  "headers",
                  "cookies",
                  "response",
                ].includes(e.target)
              : false;
          });
          return [
            {
              method,
              payloadTypes,
              responseType: validationTypes.find((e) => {
                return e.target === "response" ? e.method === method : false;
              }),
            },
          ];
        });

        const responseTypes = Object.values(
          validationTypes.reduce<
            Record<
              string,
              { method: string; types: Array<(typeof validationTypes)[number]> }
            >
          >((map, { id, target, method, resolvedType }) => {
            if (target === "response") {
              if (!map[method]) {
                map[method] = { method, types: [] };
              }
              map[method].types.push({ id, target, method, resolvedType });
            }
            return map;
          }, {}),
        );

        return {
          optionalParams: entry.optionalParams,
          routeMethods,
          responseMethods: routeMethods.map(({ method }) => {
            return {
              method,
              types:
                responseTypes.find((e) => {
                  return e.method === method;
                })?.types ?? [],
            };
          }),
          responseTypes,
        };
      };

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

        return [
          {
            id: entry.id,
            name: entry.name,
            hasSchemas: Boolean(hasParams || query?.schema.resolvedType),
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
            hasLoader: Boolean(entry.loaderType),
            loaderRoute:
              entry.loaderType?.kind === "route"
                ? entry.loaderType.text
                : undefined,
            loaderParams: entry.params.schema.map((param) => param.name),
            loaderFunction:
              entry.loaderType?.kind === "function"
                ? entry.loaderType
                : undefined,
          },
        ];
      });

      const apiRoutes = entries.flatMap(({ kind, entry }) => {
        return kind === "apiRoute"
          ? [
              {
                id: entry.id,
                name: entry.name,
                schemas: apiRouteSchemas(entry),
                client: fetchClient(entry),
              },
            ]
          : [];
      });

      /**
       * api schemas and fetch clients provided per route,
       * one asset file per route, containing both schema and fetch client;
       * dynamically imported on request.
       * */
      for (const route of apiRoutes) {
        await deployLibFile(
          createPath.libAssets(`${route.id}.ts`),
          templates.libAssetsApiRoute,
          route,
        );
      }

      /**
       * page schemas provided per route,
       * one asset file per route, containing validation schema;
       * dynamically imported on request.
       * */
      for (const route of pageRoutes) {
        await deployLibFile(
          createPath.libAssets(`${route.id}.ts`),
          templates.libAssetsPageRoute,
          route,
        );
      }

      for (const [file, template] of [
        ["index.ts", templates.libFetchIndex],
        ["types.ts", templates.libFetchTypes],
      ]) {
        await deployLibFile(createPath.libFetch(file), template, { apiRoutes });
      }
    },

    cleanupAssets: async (file?: string) => {
      if (file) {
        const entry = createRouteEntry(projectSettings, sourceFolder, file);

        if (entry) {
          await rm(createPath.libAssets(`${entry.id}.ts`), { force: true });
        }

        return;
      }

      for await (const file of glob("*.ts", {
        cwd: createPath.libAssets(),
      })) {
        await rm(createPath.libAssets(file), { force: true });
      }
    },
  };
};
