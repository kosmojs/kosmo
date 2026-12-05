import { createElement, type ReactNode } from "react";
import {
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
  return (componentLoader: ComponentLoader) => {
    const loader = async (arg: unknown) => {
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
 * Validating here makes the failure synchronous during render.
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
 * The loader is data-only. Validation has to be synchronous
 * so a failure reaches the boundary and renders the nearest `error.<ext>`,
 * instead of rejecting a loader before the page exists.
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
