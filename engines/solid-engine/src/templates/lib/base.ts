import type { RoutePreloadFuncArgs } from "@solidjs/router";
import type { MaybeLoader, PageAssets, PageValidationSchemas } from "kosmojs";
import { parseSearchParams } from "kosmojs";
import {
  getRedirectResponse,
  maybeRedirect,
  resolveModule,
  validatePage,
} from "kosmojs/pages";
import { type Accessor, createContext, useContext } from "solid-js";
import { isServer } from "solid-js/web";

/**
 * The page's validation schema, provided by the page wrapper.
 * Hooks read it synchronously to coerce already-validated values.
 * Layouts get no provider, so their hooks see raw router values.
 * */
export const PageSchemaContext = createContext<
  PageValidationSchemas | undefined
>(undefined);

export const usePageSchema = () => {
  return useContext(PageSchemaContext);
};

/**
 * The current route's loader data source, provided by the route wrapper.
 * `useLoaderData` wraps it with `createAsync` and returns a reactive accessor.
 * */
export const LoaderDataContext = createContext<Accessor<unknown> | undefined>(
  undefined,
);

/**
 * The current route's data error state, provided by the page data handler.
 * PageError uses it to swap the page for the route's error file and dismiss it.
 * The dismissed flag resets when the data source refreshes for new params/query.
 * */
export type RouteDataErrorState = {
  error: Accessor<unknown>;
  dismissed: Accessor<boolean>;
  dismiss: () => void;
};

export const RouteDataErrorContext = createContext<
  RouteDataErrorState | undefined
>(undefined);

export const useRouteDataError = () => {
  return useContext(RouteDataErrorContext);
};

/**
 * The current route's validation schema resource, provided by the page data handler.
 * PageSchema reads it to provide the schema context for hook coercion.
 * */
export const RouteDataSchemaContext = createContext<
  Accessor<PageValidationSchemas | undefined> | undefined
>(undefined);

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

      window.location.assign(redirect.location);
      return undefined;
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
  return (assetsLoader: MaybeLoader<PageAssets>) => {
    return (args: RoutePreloadFuncArgs) => {
      const result = loadRouteData(assetsLoader, args);

      /**
       * Solid Router stores the returned promise as the route's `data`
       * but only observes it when the page reads it.
       * A page that never reads `data` leaves a rejection unhandled - fatal to the SSR process.
       * Pre-observing keeps the rejection from escaping here
       * while the promise keeps rejecting for consumers that do read it (`createAsync`, ...).
       * */
      result.catch(() => {});

      return result;
    };
  };
};
