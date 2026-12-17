// biome-ignore-all lint/suspicious/noExplicitAny: props are contravariant; any accepts every component's props
import {
  createPathMatcher,
  isOperationalError,
  join,
  type LazyLoader,
  type MaybeLoader,
  type PageErrorProps,
  type PageRouteLoaderDefinition,
  type PageValidationSchemas,
  parseSearchParams,
} from "kosmojs";
import { getNavigationScope, resolveModule, validatePage } from "kosmojs/pages";
import { type Component, createContext } from "svelte";

import { handledErrors } from "{{ createImport 'lib' 'ssr/errors' }}";
import { base, pageRouteMap } from "{{ createImport 'libCore' }}";
import { errorPages } from "{{ createImport 'libPages' 'errors' }}";

/**
 * Svelte context key for the page schema.
 * */
export const PAGE_SCHEMA_KEY = Symbol("kosmo-page-schema");

/**
 * The loose component type for anything resolved dynamically
 * from a `.svelte` module's default export.
 * */
export type AnyComponent = Component<any, Record<string, unknown>, string>;

export type RawRoute = {
  name: string;
  regexp: RegExp;
  extractParams: (path: string) => Route["params"];
  lazy: boolean;
  component: MaybeLoader<AnyComponent>;
  layouts: Array<MaybeLoader<AnyComponent>>;
  routeLoader?: MaybeLoader<PageRouteLoaderDefinition> | undefined;
  schemaLoader?: MaybeLoader<PageValidationSchemas> | undefined;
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
 * Preact can prebuild the whole tree and hand back a VNode;
 * Svelte cannot - components are constructors, not values.
 * So the resolved "component" is a (constructor, props) pair
 * and the entry templates feed it to mount()/hydrate()/render().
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
 * Route context.
 *
 * Holds a getter rather than the value.
 * The getter keeps reads current across client-side navigations,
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
  const catchallRoute = createRoute({
    name: "NotFound",
    pathPattern: "",
    lazy: true,
    component: () => import("{{ createImport 'pages' '404.svelte' }}"),
    layouts: [],
  });

  const runLoader = async (key: string, fetcher: () => unknown) => {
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
      let pageComponent!: AnyComponent;

      const loaderData: Record<string, unknown> = {};

      const resolveComponent = (
        source: MaybeLoader<AnyComponent>,
      ): AnyComponent | Promise<AnyComponent> => {
        return matchedRoute.lazy
          ? resolveModule<AnyComponent>(source as LazyLoader<AnyComponent>)
          : (source as AnyComponent);
      };

      try {
        const { schemaLoader, routeLoader } = matchedRoute;

        if (schemaLoader) {
          const loaded = await withCurrentNavigation(() => {
            return resolveModule(schemaLoader);
          });

          if (!loaded) {
            throw new Error(
              `Page validation schema loader for "${name}" returned no schema`,
            );
          }

          pageSchema = loaded;
        }

        /**
         * Validate the page contract before its loader runs:
         * a page with invalid params or query must not fetch data for it,
         * and its failure must be the `ValidationError`,
         * not the `FetchError` of a request the loader should never have made.
         * */
        const validated = validatePage(pageSchema, {
          params,
          query: searchParams,
        });

        const routeDefinition = routeLoader
          ? await withCurrentNavigation(() => {
              return resolveModule(routeLoader);
            })
          : undefined;

        pageComponent = await withCurrentNavigation(() => {
          return resolveComponent(matchedRoute.component);
        });

        const loader = routeDefinition?.loader;

        loaderData[name] = await withCurrentNavigation(() => {
          return runLoader(name, () => {
            return loader
              ? loader({
                  params: validated.params,
                  query: validated.query,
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

        pageComponent = errorPages[name] as AnyComponent;
      }

      const layouts: Array<AnyComponent> = [];

      for (const source of matchedRoute.layouts || []) {
        const layout = await withCurrentNavigation(() => {
          return resolveComponent(source);
        });
        layouts.push(layout);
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
        component: {
          Component: Layouts,
          props: {
            app,
            layouts,
            page: pageComponent,
            pageError,
            route,
          },
        } satisfies RouteComponent,
        route,
        routes,
      };
    },
  };
};

export type CreateRouteOptions = {
  name: string;
  pathPattern: string;
  lazy: boolean;
  component: MaybeLoader<AnyComponent>;
  layouts: Array<MaybeLoader<AnyComponent>>;
  routeLoader?: MaybeLoader<PageRouteLoaderDefinition> | undefined;
  schemaLoader?: MaybeLoader<PageValidationSchemas> | undefined;
};

export const createRoute = ({
  name,
  pathPattern,
  lazy,
  component,
  layouts,
  routeLoader,
  schemaLoader,
}: CreateRouteOptions): RawRoute => {
  const path = join(base, pathPattern);

  const { regexp, matcher } = createPathMatcher<Route["params"]>(path);

  return {
    name,
    regexp,
    extractParams: (path) => {
      const match = matcher(path);
      return match ? match.params : {};
    },
    lazy,
    component,
    layouts,
    routeLoader,
    schemaLoader,
  };
};
