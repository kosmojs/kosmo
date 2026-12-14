import {
  createPathMatcher,
  isOperationalError,
  join,
  type PageErrorProps,
  type PageValidationSchemas,
  parseSearchParams,
} from "kosmojs";
import { getNavigationScope, validatePage } from "kosmojs/pages";
import { type Component, createContext } from "svelte";

import { handledErrors } from "{{ createImport 'lib' 'ssr/errors' }}";
import { base, pageRouteMap } from "{{ createImport 'libCore' }}";
import { errorPages } from "{{ createImport 'libPages' 'errors' }}";

export type {
  PageErrorProps,
  PageRouteSerialized,
  PageValidationSchemas,
  RenderToStringWrapper,
  RoutePathMethods,
  RouterFactoryReturn,
  SSRRenderWrapper,
} from "kosmojs";
export {
  clientRenderFactory,
  coercePageData,
  createErrorPageFactory,
  createNavigationListener,
  createRouterFactory,
  navigateHref,
  serverRenderFactory,
  validatePage,
  withNavigationScope,
} from "kosmojs/pages";

export type PageSchemaModule = {
  validationSchemas: PageValidationSchemas;
};

export type PageSchemaLoader = () =>
  | PageValidationSchemas
  | PageSchemaModule
  | Promise<PageValidationSchemas | PageSchemaModule>;

export const unwrapPageSchema = (
  value: PageValidationSchemas | PageSchemaModule,
): PageValidationSchemas => {
  return "validationSchemas" in value ? value.validationSchemas : value;
};

/**
 * Svelte context key for the page schema.
 *
 * Layouts provide nothing under it, so their hooks fall back to raw route values.
 * */
export const PAGE_SCHEMA_KEY = Symbol("kosmo-page-schema");

/**
 * The loose component type for anything resolved dynamically from a `.svelte`
 * module's default export.
 *
 * It must be `any`-propped, not `never`-propped: a `Component<never>` is a
 * function accepting `never`, so - by parameter contravariance - no real
 * component is assignable to it and `<Layout />` fails to typecheck.
 * */
export type AnyComponent = Component<any, any, any>;

export type RawRoute = {
  name: string;
  regexp: RegExp;
  extractParams: (path: string) => Route["params"];
  loader: () => Promise<RouteModule>;
  layouts: Array<[name: string, source: () => Promise<LayoutModule>]>;
  schema?: PageSchemaLoader | undefined;
};

type Loader = (
  route: Pick<Route, "name" | "params" | "paramsEntries" | "searchParams"> & {
    /**
     * Aborts once a newer navigation starts - pass it on to the fetch client.
     * Undefined on the server and on the initial client render.
     * */
    signal?: AbortSignal | undefined;
  },
) => Promise<unknown> | undefined;

/**
 * `.svelte` modules export their component as `default`; an optional data
 * `loader` comes from a `<script module>` block.
 * */
type LayoutModule = {
  default: AnyComponent;
  loader?: Loader;
};

type RouteModule = {
  default: AnyComponent;
  loader?: Loader;
};

/**
 * Props of <Layouts>, the fixed root component every route renders through.
 * */
export type LayoutsProps = {
  app: AnyComponent;
  layouts: Array<AnyComponent>;
  page: AnyComponent;
  pageError?: PageErrorProps | undefined;
  route: Route;
};

/**
 * Preact can prebuild the whole tree and hand back a VNode; Svelte cannot -
 * components are constructors, not values. So the resolved "component" is a
 * (constructor, props) pair and the entry templates feed it to
 * mount()/hydrate()/render().
 * */
export type RouteComponent = {
  Component: Component<LayoutsProps>;
  props: LayoutsProps;
};

export type Route = {
  name: string;
  params: Record<string, string | Array<string>>;
  paramsEntries: [keys: Array<string>, values: Array<unknown>];
  searchParams: Record<string, unknown>;
  loaderData: Record<string, unknown>;
  schema?: PageValidationSchemas | undefined;
};

/**
 * Route context, the Svelte counterpart to MDX's Preact RouterContext.
 *
 * Holds a getter rather than the value: <Layouts> receives `route` as a prop,
 * and reading a prop into a non-reactive position at init is exactly what
 * Svelte's `state_referenced_locally` check flags.
 * The getter also keeps reads current across client-side navigations,
 * which reuse the mounted <Layouts> and only swap its props.
 *
 * `createContext` returns a typed [get, set] pair and `get` throws when no parent called `set`,
 * so a page rendered outside <Layouts> fails loudly.
 * */
export const [getRouteContext, setRouteContext] = createContext<() => Route>();

export const createRouter = (
  routes: Array<RawRoute>,
  app: AnyComponent,
  Layouts: Component<LayoutsProps>,
) => {
  const catchallRoute = createRoute(
    "NotFound",
    "",
    () => import("{{ createImport 'pages' '404.svelte' }}"),
    [],
  );

  const runLoader = async (key: string, fetcher: () => ReturnType<Loader>) => {
    if (typeof window === "undefined" || !window.__KOSMO_HYDRATION_DATA__) {
      return fetcher();
    }
    return key in window.__KOSMO_HYDRATION_DATA__
      ? window.__KOSMO_HYDRATION_DATA__[key]
      : fetcher();
  };

  return {
    async resolve(urlArg?: URL) {
      const scope = getNavigationScope();

      const url = urlArg || scope?.url || new URL(window.location.href);

      // only a client-side navigation carries a signal
      const signal = urlArg ? undefined : scope?.signal;

      // a superseded navigation stops at the next await instead of rendering;
      // the listener ignores the rejection once its signal is aborted
      const withCurrentNavigation = async <T>(fn: () => T | PromiseLike<T>) => {
        const result = await fn();
        signal?.throwIfAborted();
        return result;
      };

      const searchParams = parseSearchParams(url);

      /**
       * The routes array is generated pre-sorted by specificity
       * (static beats required beats optional beats splat, token by token),
       * the same ordering the SSR server registers routes in -
       * so the first pattern that matches IS the most specific one,
       * and CSR resolution stays consistent with SSR.
       * A route with optional parameters matches a range of segment counts,
       * which is why no segment-count heuristic can disambiguate here.
       * Lightweight `RegExp.test()` on linear scan - no capture allocation.
       * */
      const matchedRoute =
        routes.find(({ regexp }) => {
          return regexp.test(url.pathname);
        }) || catchallRoute;

      const params = matchedRoute
        ? matchedRoute.extractParams(url.pathname)
        : {};

      const name = matchedRoute.name as keyof typeof pageRouteMap;

      const paramNames = pageRouteMap[name]
        ? pageRouteMap[name].params.map(({ name }) => name)
        : [];

      const paramsEntries = (
        Array.isArray(paramNames)
          ? [paramNames, paramNames.map((key) => params[key])]
          : [
              // fallback
              Object.keys(params),
              Object.values(params),
            ]
      ) as never;

      let pageError: PageErrorProps | undefined;
      let pageSchema: PageValidationSchemas | undefined;
      let routeModule!: RouteModule;

      try {
        const schemaLoader = matchedRoute.schema;

        if (schemaLoader) {
          const loaded = await withCurrentNavigation(() => {
            return schemaLoader();
          });

          if (!loaded) {
            throw new Error(
              `Page validation schema loader for "${name}" returned no schema`,
            );
          }

          pageSchema = unwrapPageSchema(loaded);

          if (!pageSchema) {
            throw new Error(`Page validation schema for "${name}" is missing`);
          }

          validatePage(pageSchema, {
            params,
            query: searchParams,
          });
        }

        routeModule = await withCurrentNavigation(() => {
          return matchedRoute.loader();
        });
      } catch (error) {
        const kind = isOperationalError(error);

        if (!errorPages[name] || !kind) {
          throw error;
        }

        if (typeof error === "object" && error) {
          handledErrors.set(error, true);
        }

        const cause = (error as { cause?: unknown } | undefined)?.cause;

        if (cause && typeof cause === "object") {
          handledErrors.set(cause, true);
        }

        pageError = {
          kind,
          error: error as never,
          reset: () => {
            if (typeof window !== "undefined") {
              window.location.reload();
            }
          },
          params,
          query: searchParams,
        };

        routeModule = { default: errorPages[name] as never };
      }

      const loaderData: Record<string, unknown> = {};

      if (!pageError) {
        try {
          loaderData[name] = await withCurrentNavigation(() => {
            return runLoader(name, () => {
              return routeModule.loader
                ? routeModule.loader({
                    name,
                    params,
                    paramsEntries,
                    searchParams,
                    signal,
                  })
                : undefined; // should not survive serialization if no loader defined
            });
          });
        } catch (error) {
          const kind = isOperationalError(error);

          if (!errorPages[name] || !kind) {
            throw error;
          }

          if (typeof error === "object" && error) {
            handledErrors.set(error, true);
          }

          const cause = (error as { cause?: unknown } | undefined)?.cause;

          if (cause && typeof cause === "object") {
            handledErrors.set(cause, true);
          }

          pageError = {
            kind,
            error: error as never,
            reset: () => {
              if (typeof window !== "undefined") {
                window.location.reload();
              }
            },
            params,
            query: searchParams,
          };

          routeModule = { default: errorPages[name] as never };
        }
      }

      const layouts: Array<AnyComponent> = [];

      for (const [layoutName, source] of matchedRoute.layouts || []) {
        const layoutModule = await withCurrentNavigation(() => source());

        layouts.push(layoutModule.default);

        const key = `${layoutName}/layout`;

        loaderData[key] = await withCurrentNavigation(() => {
          return runLoader(key, () => {
            return layoutModule.loader
              ? layoutModule.loader({
                  name: layoutName,
                  params,
                  paramsEntries,
                  searchParams,
                  signal,
                })
              : undefined; // should not survive serialization if no loader defined
          });
        });
      }

      const route: Route = {
        name,
        params,
        paramsEntries,
        searchParams,
        loaderData,
        schema: pageSchema,
      };

      return {
        // <Layouts> folds [app, ...layouts] around the page - Svelte has no
        // vnode children to reduce over the way `h(layout, { children })` does.
        component: {
          Component: Layouts,
          props: {
            app,
            layouts,
            page: routeModule.default,
            pageError,
            route,
          },
        } satisfies RouteComponent,
        route,
      };
    },
  };
};

export const createRoute = (
  name: string,
  pathPattern: string,
  loader: RawRoute["loader"],
  layouts: RawRoute["layouts"],
  schema?: PageSchemaLoader,
): RawRoute => {
  const path = join(base, pathPattern);

  const { regexp, matcher } = createPathMatcher<Route["params"]>(path);

  return {
    name,
    regexp,
    extractParams: (path) => {
      const match = matcher(path);
      return match ? match.params : {};
    },
    loader,
    layouts,
    schema,
  };
};
