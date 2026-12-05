import { MDXProvider } from "@mdx-js/preact";
import { type ComponentType, createContext, h, type VNode } from "preact";

import {
  createPathMatcher,
  join,
  type PageErrorProps,
  parseSearchParams,
} from "@kosmojs/core";
import { isOperationalError } from "@kosmojs/core/errors";
import { getNavigationScope, validatePage } from "@kosmojs/core/pages";

import { errorPages } from "{{ createImport 'lib' 'pages:errors' }}";
import { validationSchemas } from "{{ createImport 'lib' 'pages:schemas' }}";
import { base, pageRouteMap } from "{{ createImport 'libCore' }}";
import { handledErrors } from "{{ createImport 'libCore' 'ssr' }}";

export type {
  PageRouteSerialized,
  PageValidationSchemas,
  RenderToStringWrapper,
  RoutePathMethods,
  RouterFactoryReturn,
  SSRRenderWrapper,
} from "@kosmojs/core";
export {
  clientRenderFactory,
  createErrorPageFactory,
  createNavigationListener,
  createRouterFactory,
  navigateHref,
  serverRenderFactory,
  validatePage,
  withNavigationScope,
} from "@kosmojs/core/pages";

export type RawRoute = {
  name: string;
  regexp: RegExp;
  extractParams: (path: string) => Route["params"];
  loader: () => Promise<RouteModule>;
  layouts: Array<[name: string, source: () => Promise<LayoutModule>]>;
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

type LayoutModule = {
  default: ComponentType;
  loader?: Loader;
};

type RouteModule = {
  default: ComponentType;
  frontmatter: Route["frontmatter"];
  loader?: Loader;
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

export const createRouter = (
  routes: Array<RawRoute>,
  app: ComponentType,
  opt: { components?: Record<string, ComponentType<never>> },
) => {
  const catchallRoute = createRoute(
    "NotFound",
    "",
    () => import("{{ createImport 'pages' '404.mdx' }}"),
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

      // The routes array is generated pre-sorted by specificity
      // (static beats required beats optional beats splat, token by token),
      // the same ordering the SSR server registers routes in -
      // so the first pattern that matches IS the most specific one,
      // and CSR resolution stays consistent with SSR.
      // A route with optional parameters matches a range of segment counts,
      // which is why no segment-count heuristic can disambiguate here.
      // Lightweight `RegExp.test()` on linear scan - no capture allocation.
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
      let routeModule!: RouteModule;

      try {
        validatePage(validationSchemas[name], {
          params,
          query: searchParams,
        });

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

        routeModule = {
          default: errorPages[name] as never,
          frontmatter: {},
        };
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

          routeModule = {
            default: errorPages[name] as never,
            frontmatter: {},
          };
        }
      }

      const { frontmatter = {} } = routeModule;

      const layouts: Array<{
        name: string;
        component: LayoutModule["default"];
      }> = [];

      for (const [name, source] of matchedRoute.layouts || []) {
        const layoutModule = await withCurrentNavigation(() => source());

        layouts.push({ name, component: layoutModule.default });

        const key = `${name}/layout`;

        loaderData[key] = await withCurrentNavigation(() => {
          return runLoader(key, () => {
            return layoutModule.loader
              ? layoutModule.loader({
                  name,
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
        frontmatter,
        loaderData,
      };

      // On client-side navigation the new tree is rendered over the mounted one.
      // A layout at the same depth in both routes is the same component,
      // so Preact keeps it mounted, with its state;
      // the page gets a new key every time, so it mounts anew
      // even when only the query changed, as on Svelte.
      renderCount += 1;

      const page = h(routeModule.default, {
        key: renderCount,
        ...(pageError ?? {}),
      } as never);

      const tree = pageError
        ? h(PageErrorProvider, { value: pageError }, page)
        : page;

      const component = [{ name: "", component: app }, ...layouts].reduce(
        (children, { component }) => {
          return h(component, { children } as never);
        },
        tree,
      );

      return {
        component: h(
          RouterProvider,
          { value: route },
          h(MDXProvider, opt as never, component),
        ),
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
  };
};
