import { reportHandledError, reportRouteError } from "virtual:kosmo/ssr-errors";
import type { RoutePreloadFuncArgs } from "@solidjs/router";
import { isServer } from "@solidjs/web";
import type { MaybeLoader, PageAssets, PageValidationSchemas } from "kosmojs";
import { isOperationalError, parseSearchParams } from "kosmojs";
import {
  getRedirectResponse,
  maybeRedirect,
  resolveModule,
  validatePage,
} from "kosmojs/pages";
import { type Accessor, createContext, useContext } from "solid-js";

import { errorPages } from "{{ createImport 'libPages' 'errors' }}";

/**
 * The page's validation schema, provided by the page wrapper.
 * Hooks read it synchronously to coerce already-validated values.
 * Layouts get no provider, so their hooks see raw router values.
 * */
export const PageSchemaContext = createContext<PageValidationSchemas | null>(
  null,
);

export const usePageSchema = () => {
  return useContext(PageSchemaContext);
};

/**
 * The current route's loader data source, provided by the route wrapper.
 * `useLoaderData` returns it as a reactive accessor.
 * */
export const LoaderDataContext = createContext<Accessor<unknown> | null>(null);

/**
 * The current route's validation schema source, provided by the page data handler.
 * PageSchema reads it to provide the schema context for hook coercion.
 * */
export const RouteDataSchemaContext = createContext<Accessor<
  PageValidationSchemas | undefined
> | null>(null);

export const useRouteDataSchema = () => {
  return useContext(RouteDataSchemaContext);
};

/**
 * Resolves a route's data: loads and validates the schema when present,
 * coerces params/query, then calls the loader defined by `defineRoute`.
 * Shared by the Solid Router preload and same-route param/query refreshes.
 * */
export const loadRouteData = async (
  assetsLoader: MaybeLoader<PageAssets>,
  input: {
    params: Record<string, unknown>;
    location: { search: string };
    intent?: RoutePreloadFuncArgs["intent"] | undefined;
  },
) => {
  /**
   * Capture the router values synchronously; the reactive router proxies may move
   * while the schema or route module is loading.
   * */
  const paramsInput = { ...input.params };
  const search = input.location.search;

  /**
   * Load and validate the route contract before its loader runs,
   * so a page that rejects its params or query never starts the fetch.
   * The schema is loaded dynamically on the client and imported statically on the server;
   * */
  const assets = await resolveModule(assetsLoader);
  const queryInput = parseSearchParams(search);

  // on the server the redirect is resolved before the render starts, by `serverRouter`
  if (!isServer) {
    try {
      await maybeRedirect(assets.redirect, {
        params: paramsInput,
        query: queryInput,
      });
    } catch (error) {
      const redirect = getRedirectResponse(error);

      if (!redirect) {
        throw error;
      }

      // a link preload only warms the route, it must not navigate
      if (input.intent === "preload") {
        return undefined;
      }

      window.location.assign(redirect.location);

      // left pending while the document navigates, so the page is not rendered meanwhile
      return new Promise<never>(() => {});
    }
  }

  const { params, query } = validatePage(assets.validationSchemas, {
    params: paramsInput,
    query: queryInput,
  });

  const loader = assets.loader;

  return typeof loader === "function"
    ? loader({ params, query, signal: undefined })
    : undefined;
};

/**
 * Route-level preload wrapper for a page route's `index.ts`.
 *
 * Loads the route's schema, validates and coerces the router's params and query against it,
 * then calls the loader defined by `defineRoute` with `{ params, query, signal: undefined }`
 * and returns its result as the route data.
 * */
export const loaderFactory = () => {
  return (assetsLoader: MaybeLoader<PageAssets>, errorKey: string) => {
    return (args: RoutePreloadFuncArgs) => {
      const result = loadRouteData(assetsLoader, args);

      /**
       * Solid Router stores the returned promise as the route's `data`
       * but only observes it when the page reads it.
       * A page that never reads `data` leaves a rejection unhandled - fatal to the SSR process.
       * Pre-observing keeps the rejection from escaping here
       * while the promise keeps rejecting for consumers that do read it.
       * It is also where the SSR server learns of the route failure,
       * as Solid contains a rejection in the nearest boundary.
       * A rejection the route's error file renders is reported handled up front:
       * streamed, Solid may resolve it past the shell and leave the error file to the client.
       * */
      result.catch((error) => {
        if (errorPages[errorKey] && isOperationalError(error)) {
          reportHandledError(error);
        } else {
          reportRouteError(error);
        }
      });

      return result;
    };
  };
};
