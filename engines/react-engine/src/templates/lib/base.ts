import {
  isOperationalError,
  type PageErrorProps,
  type PageValidationSchemas,
  parseSearchParams,
} from "kosmojs";
import { validatePage } from "kosmojs/pages";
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

export type {
  PageRouteSerialized,
  PageValidationSchemas,
  RenderToStreamWrapper,
  RenderToStringWrapper,
  RoutePathMethods,
  RouterFactoryReturn,
  SSRRenderWrapper,
} from "kosmojs";
export { parseSearchParams } from "kosmojs";
export {
  clientRenderFactory,
  coercePageData,
  createErrorPageFactory,
  createRouterFactory,
  serverRenderFactory,
  validatePage,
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

export type ComponentLoader = () => Promise<{
  loader?: (arg: unknown) => Promise<unknown>;
}>;

export const loaderFactory = () => {
  return (
    name: string,
    componentLoader: ComponentLoader,
    schemaLoader?: PageSchemaLoader,
  ) => {
    return async (arg: LoaderFunctionArgs) => {
      /**
       * Validate the contract before the page's loader runs,
       * so an invalid page never starts its fetch,
       * and the `ValidationError` reaches the route's `ErrorBoundary`.
       * */
      if (schemaLoader) {
        const loaded = await schemaLoader();
        const schema = unwrapPageSchema(loaded);
        validatePage(schema, {
          params: normalizeParams(name, { ...arg.params }),
          query: parseSearchParams(arg.request.url),
        });
      }

      const component = await componentLoader();

      /**
       * Return null, not undefined, when a route has no loader.
       * React Router keys hydration data by route id;
       * an undefined value is dropped by JSON.stringify during serialization,
       * leaving the id absent, which makes RR re-run the loader on the client and double-render.
       * null survives serialization, so the id stays present.
       * */
      return typeof component.loader === "function"
        ? await component.loader(arg)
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
