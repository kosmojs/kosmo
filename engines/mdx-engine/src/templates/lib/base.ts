import { MDXProvider } from "@mdx-js/preact";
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
import { type ComponentType, createContext, h, type VNode } from "preact";

import { handledErrors } from "{{ createImport 'lib' 'ssr/errors' }}";
import { base, pageRouteMap } from "{{ createImport 'libCore' }}";
import { errorPages } from "{{ createImport 'libPages' 'errors' }}";

export type ComponentModule = {
  default: ComponentType;
  frontmatter?: Record<string, unknown>;
};

type ComponentModuleSource = ComponentModule | (() => Promise<ComponentModule>);

export type RawRoute = {
  name: string;
  regexp: RegExp;
  extractParams: (path: string) => Route["params"];
  lazy: boolean;
  component: ComponentModuleSource;
  layouts: Array<MaybeLoader<ComponentType>>;
  routeLoader?: MaybeLoader<PageRouteLoaderDefinition> | undefined;
  schemaLoader?: MaybeLoader<PageValidationSchemas> | undefined;
};

export type RouteComponent = VNode<{ value: Route }>;

export type Route = {
  name: string;
  params: Record<string, string | Array<string>>;
  paramsEntries: [keys: Array<string>, values: Array<unknown>];
  searchParams: Record<string, unknown>;
  frontmatter: Record<string, unknown>;
  loaderData: Record<string, unknown>;
};

export const RouterContext = createContext<Route>({
  name: "",
  params: {},
  paramsEntries: [[], []],
  searchParams: {},
  frontmatter: {},
  loaderData: {},
});

export const RouterProvider = RouterContext.Provider;

export const PageErrorContext = createContext<PageErrorProps | undefined>(
  undefined,
);

export const PageErrorProvider = PageErrorContext.Provider;

/**
 * The page's validation schema, provided only around the page.
 * Layouts are folded above it, so they get no schema
 * and their hooks return raw route values.
 * */
export const PageSchemaContext = createContext<
  PageValidationSchemas | undefined
>(undefined);

export const PageSchemaProvider = PageSchemaContext.Provider;

export const createRouter = (
  routes: Array<RawRoute>,
  app: ComponentType,
  opt: { components?: Record<string, ComponentType<never>> },
) => {
  const catchallRoute = createRoute({
    name: "NotFound",
    pathPattern: "",
    lazy: true,
    component: () => import("{{ createImport 'pages' '404.mdx' }}"),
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

  // keys the page, so every navigation mounts it anew - see below
  let renderCount = 0;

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
      let routeModule!: ComponentModule;

      const loaderData: Record<string, unknown> = {};

      const resolveComponentModule = (
        source: ComponentModuleSource,
      ): ComponentModule | Promise<ComponentModule> => {
        return matchedRoute.lazy
          ? (source as () => Promise<ComponentModule>)()
          : (source as ComponentModule);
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

        routeModule = await withCurrentNavigation(() => {
          return resolveComponentModule(matchedRoute.component);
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

        routeModule = {
          default: errorPages[name] as never,
          frontmatter: {},
        };
      }

      const { frontmatter = {} } = routeModule;

      const layouts: Array<ComponentType> = [];

      for (const source of matchedRoute.layouts || []) {
        const layout = await withCurrentNavigation(() => {
          return matchedRoute.lazy
            ? resolveModule<ComponentType>(source as LazyLoader<ComponentType>)
            : (source as ComponentType);
        });

        layouts.push(layout);
      }

      const route: Route = {
        name,
        params,
        paramsEntries,
        searchParams,
        frontmatter,
        loaderData,
      };

      /**
       * On client-side navigation the new tree is rendered over the mounted one.
       * A layout at the same depth in both routes is the same component,
       * so Preact keeps it mounted, with its state;
       * the page gets a new key every time, so it mounts anew
       * even when only the query changed, as on Svelte.
       * */
      renderCount += 1;

      const page = h(routeModule.default, {
        key: renderCount,
        ...(pageError ?? {}),
      } as never);

      const pageWithSchema = h(PageSchemaProvider, { value: pageSchema }, page);

      const tree: VNode<any> = pageError
        ? h(PageErrorProvider, { value: pageError }, pageWithSchema)
        : pageWithSchema;

      const component = [app, ...layouts].reduce((children, component) => {
        return h(component, { children } as never);
      }, tree);

      return {
        component: h(
          RouterProvider,
          { value: route },
          h(MDXProvider, opt as never, component),
        ),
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
  component: ComponentModuleSource;
  layouts: Array<MaybeLoader<ComponentType>>;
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
