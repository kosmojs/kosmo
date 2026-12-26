import { reportHandledError, reportRouteError } from "virtual:kosmo/ssr-errors";
import {
  HTTPError,
  isOperationalError,
  type MaybeLoader,
  type PageAssets,
  type PageErrorProps,
  parseSearchParams,
} from "kosmojs";
import {
  getRedirectResponse,
  maybeRedirect,
  type RouteContext,
  resolveModule,
  validatePage,
} from "kosmojs/pages";
import { createElement } from "react";
import {
  type LoaderFunctionArgs,
  useParams,
  useRevalidator,
  useRouteError,
  useSearchParams,
} from "react-router";

import { normalizeParams } from "./use";

import { errorPages } from "{{ createImport 'libPages' 'errors' }}";
import RootErrorPage from "{{ createImport 'pages' 'error.tsx' }}";

export type Route = RouteContext;

export const loaderFactory = () => {
  return (name: string, assetsLoader: MaybeLoader<PageAssets>) => {
    const loadRoute = async (arg: LoaderFunctionArgs) => {
      const normalizedParams = normalizeParams(name, { ...arg.params });
      const query = parseSearchParams(arg.request.url);
      const assets = await resolveModule(assetsLoader);

      try {
        await maybeRedirect(assets.redirect, {
          params: normalizedParams,
          query,
        });
      } catch (error) {
        const redirect = getRedirectResponse(error);

        if (!redirect) {
          throw error;
        }

        /**
         * React Router resolves relative redirect Locations against its basename.
         * Make the declared absolute path/URL absolute first so it is carried as written.
         * */
        throw new Response(null, {
          status: redirect.status,
          headers: {
            Location: new URL(redirect.location, arg.request.url).href,
          },
        });
      }

      /**
       * Validate the contract before the route loader runs,
       * so an invalid page never starts its fetch,
       * and the `ValidationError` reaches the route's `ErrorBoundary`.
       * */
      const { params, query: coercedQuery } = validatePage(
        assets.validationSchemas,
        {
          params: normalizedParams,
          query,
        },
      );

      const loader = assets.loader;

      /**
       * Return null, not undefined, when a route has no loader.
       * React Router keys hydration data by route id;
       * an undefined value is dropped by JSON.stringify during serialization,
       * leaving the id absent, which makes RR re-run the loader on the client and double-render.
       * null survives serialization, so the id stays present.
       * */
      return typeof loader === "function"
        ? await loader({
            params,
            query: coercedQuery,
            signal: arg.request.signal,
          })
        : null;
    };

    return async (arg: LoaderFunctionArgs) => {
      try {
        return await loadRoute(arg);
      } catch (error) {
        /**
         * React Router keeps a loader rejection to itself and renders the route's boundary,
         * so the SSR server learns of a route failure only from this report.
         * */
        reportRouteError(error);
        throw error;
      }
    };
  };
};

/**
 * A route-level error boundary that renders the nearest `error.<ext>`.
 *
 * Only operational errors (ValidationError, FetchError, HTTPError) are shown;
 * a rendering bug is rethrown, so it reaches the layout boundary above it.
 * */
export const createOperationalErrorBoundary = (key: string) => {
  return function OperationalErrorBoundary() {
    const error = useRouteError();
    const params = normalizeParams(key, useParams());
    const [search] = useSearchParams();
    const revalidator = useRevalidator();

    const ErrorPage = errorPages[key] ?? RootErrorPage;
    const kind = isOperationalError(error);

    if (!kind) {
      throw error;
    }

    reportHandledError(error);

    return createElement(ErrorPage as never, {
      kind,
      error: error as never,
      reset: () => revalidator.revalidate(),
      params,
      query: Object.fromEntries(search),
    } satisfies PageErrorProps);
  };
};

/**
 * The catch-all route: renders the root `pages/error.*` with a synthetic 404.
 * */
export const NotFound = () => {
  return createElement(RootErrorPage, {
    kind: "http",
    error: new HTTPError([404, "Not Found"]),
    params: {},
    query: {},
  } satisfies PageErrorProps);
};
