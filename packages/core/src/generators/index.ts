import type {
  ApiRoute,
  ApiRouteSerialized,
  CSRFactory,
  PageRoute,
  PageRouteSerialized,
  RouterFactoryReturn,
  SSRFactory,
} from "../types";

export * from "./navigation";

export const routeRenderHelpers = () => {
  return {
    serializeApiRoute({
      name,
      pathPattern,
      params,
      validationDefinitions,
    }: ApiRoute) {
      return JSON.stringify({
        name,
        pathPattern,
        params: params.schema.map(({ kind, name }) => ({ kind, name })),
        numericProperties: {
          params: params.schema.flatMap(({ name }) => {
            return params.resolvedType?.numericProperties?.includes(name)
              ? [name]
              : [];
          }),
          query: validationDefinitions.reduce<
            ApiRouteSerialized["numericProperties"]["query"]
          >((map, e) => {
            if (e.target === "query") {
              map[e.method] = e.schema.resolvedType?.numericProperties || [];
            }
            return map;
          }, {}),
        },
        booleanProperties: {
          query: validationDefinitions.reduce<
            ApiRouteSerialized["booleanProperties"]["query"]
          >((map, e) => {
            if (e.target === "query") {
              map[e.method] = e.schema.resolvedType?.booleanProperties || [];
            }
            return map;
          }, {}),
        },
      } satisfies ApiRouteSerialized);
    },

    serializePageRoute({
      name,
      pathPattern,
      params,
      validationDefinitions,
    }: PageRoute) {
      return JSON.stringify({
        name,
        pathPattern,
        params: params.schema.map(({ kind, name }) => ({ kind, name })),
        numericProperties: {
          params: params.resolvedType?.numericProperties ?? [],
          query: validationDefinitions
            ? validationDefinitions?.flatMap(({ target, schema }) => {
                return target === "query"
                  ? schema.resolvedType?.numericProperties || []
                  : [];
              })
            : [],
        },
        booleanProperties: {
          query: validationDefinitions
            ? validationDefinitions?.flatMap(({ target, schema }) => {
                return target === "query"
                  ? schema.resolvedType?.booleanProperties || []
                  : [];
              })
            : [],
        },
      } satisfies PageRouteSerialized);
    },
  };
};

export const createRouterFactory = <
  RouteT,
  ComponentT,
  OptionsT extends {
    client?: Record<string, unknown>;
    server?: Record<string, unknown>;
  } = {},
  ClientReturnT = RouterFactoryReturn<
    ComponentT,
    OptionsT extends { client: object } ? OptionsT["client"] : {}
  >,
  ServerReturnT = RouterFactoryReturn<
    ComponentT,
    OptionsT extends { server: object } ? OptionsT["server"] : {}
  >,
>() => {
  return (
    factory: (routes: Array<RouteT>) => {
      clientRouter: () => ClientReturnT;
      serverRouter: (url: URL) => ServerReturnT;
    },
  ) => factory;
};

export const serverRenderFactory: <
  StreamImplementationRequired extends boolean = true,
>() => SSRFactory<StreamImplementationRequired> = () => {
  return (factory) => factory();
};

export const clientRenderFactory: () => CSRFactory = () => {
  return async (factory) => {
    const methods = factory();
    if (window.__KOSMO_HYDRATION_BOOL__) {
      if (typeof methods.hydrate === "function") {
        await methods.hydrate();
      } else {
        console.error("❌ `hydrate` method is required in entry/client");
      }
    } else {
      if (typeof methods.mount === "function") {
        await methods.mount();
      } else {
        console.error("❌ `mount` method is required in entry/client");
      }
    }
  };
};
