import {
  isOperationalError,
  type MaybeLoader,
  type PageErrorProps,
  type PageRouteLoaderDefinition,
  type PageValidationSchemas,
  parseSearchParams,
} from "kosmojs";
import { resolveModule, validatePage } from "kosmojs/pages";
import { createElement } from "react";
import {
  type LoaderFunctionArgs,
  useParams,
  useRevalidator,
  useRouteError,
  useSearchParams,
} from "react-router";

import { normalizeParams } from "./use";

import { handledErrors } from "{{ createImport 'lib' 'ssr/errors' }}";
import { errorPages } from "{{ createImport 'libPages' 'errors' }}";

export const loaderFactory = () => {
  return (
    name: string,
    routeLoader: MaybeLoader<PageRouteLoaderDefinition>,
    schemaLoader?: MaybeLoader<PageValidationSchemas>,
  ) => {
    return async (arg: LoaderFunctionArgs) => {
      const normalizedParams = normalizeParams(name, { ...arg.params });
      const query = parseSearchParams(arg.request.url);

      /**
       * Validate the contract before the route loader runs,
       * so an invalid page never starts its fetch,
       * and the `ValidationError` reaches the route's `ErrorBoundary`.
       * */
      const schema = schemaLoader
        ? await resolveModule(schemaLoader)
        : undefined;

      const { params, query: coercedQuery } = validatePage(schema, {
        params: normalizedParams,
        query,
      });

      const route = await resolveModule(routeLoader);
      const loader = route?.loader;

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

    const ErrorPage = errorPages[key];
    const kind = isOperationalError(error);

    if (!ErrorPage || !kind) {
      throw error;
    }

    if (typeof error === "object" && error) {
      handledErrors.set(error, true);
    }

    const cause = (error as { cause?: unknown } | undefined)?.cause;

    if (cause && typeof cause === "object") {
      handledErrors.set(cause, true);
    }

    return createElement(ErrorPage as never, {
      kind,
      error: error as never,
      reset: () => revalidator.revalidate(),
      params,
      query: Object.fromEntries(search),
    } satisfies PageErrorProps);
  };
};
