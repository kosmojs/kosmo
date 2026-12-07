import { createElement, type ReactNode } from "react";
import {
  type LoaderFunctionArgs,
  useParams,
  useRevalidator,
  useRouteError,
  useSearchParams,
} from "react-router";

import { type PageErrorProps, parseSearchParams } from "@kosmojs/core";
import { isOperationalError } from "@kosmojs/core/errors";
import { validatePage } from "@kosmojs/core/pages";

import { normalizeParams } from "./use";

import { errorPages } from "{{ createImport 'lib' 'pages:errors' }}";
import { validationSchemas } from "{{ createImport 'lib' 'pages:schemas' }}";
import { handledErrors } from "{{ createImport 'libCore' 'ssr' }}";

export type {
  PageRouteSerialized,
  PageValidationSchemas,
  RenderToStreamWrapper,
  RenderToStringWrapper,
  RoutePathMethods,
  RouterFactoryReturn,
  SSRRenderWrapper,
} from "@kosmojs/core";
export { parseSearchParams } from "@kosmojs/core";
export {
  clientRenderFactory,
  createErrorPageFactory,
  createRouterFactory,
  serverRenderFactory,
  validatePage,
} from "@kosmojs/core/pages";

export type ComponentLoader = () => Promise<{
  loader?: (arg: unknown) => Promise<unknown>;
}>;

export const loaderFactory = (opt?: { withPreload?: boolean }) => {
  return (
    name: string,
    validate: boolean,
    componentLoader: ComponentLoader,
  ) => {
    const loader = async (arg: LoaderFunctionArgs) => {
      /**
       * Validate the route contract before its loader runs. A loader fetches data for the page,
       * so running it with values the page rejects wastes the request and lets its failure win -
       * a `400` from the API would render as a fetch error though the page itself is invalid.
       * Thrown from the loader, the `ValidationError` reaches the same `ErrorBoundary` a render-time failure would.
       * */
      if (validate) {
        validatePage(validationSchemas[name], {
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
    return opt?.withPreload ? { loader } : {};
  };
};

type PageGuardProps = {
  name: string;
  params: Record<string, unknown>;
  query: Record<string, unknown>;
  /** layouts have no page contract of their own */
  validate: boolean;
  children: ReactNode;
};

/**
 * Runs the route contract inside the boundary.
 * The loader validates first, so this is the render-time safety net for trees mounted without it;
 * a failure here still reaches the boundary synchronously.
 * */
const PageGuard = (props: PageGuardProps) => {
  if (props.validate) {
    validatePage(validationSchemas[props.name], {
      params: normalizeParams(props.name, { ...props.params }),
      query: { ...props.query },
    });
  }
  return props.children;
};

/**
 * Validates the page contract during render, inside the route's ErrorBoundary.
 *
 * The generated loader validates before the page's own loader runs, so a rejected page never fetches.
 * This guard keeps the contract enforced when a page tree is rendered without that loader,
 * and its synchronous failure still renders the nearest `error.<ext>`.
 * */
export const withOperationalErrorGuard = (
  Page: any,
  name: string,
  validate = true,
) => {
  return function PageGuardFactory(props: any) {
    const params = useParams();
    const [search] = useSearchParams();

    return createElement(PageGuard, {
      name,
      params,
      query: parseSearchParams(`?${search.toString()}`),
      validate,
      children: createElement(Page, props),
    });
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
