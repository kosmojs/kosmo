import {
  type RouteSectionProps,
  useLocation,
  useParams,
} from "@solidjs/router";
import { isOperationalError, parseSearchParams } from "kosmojs";
import { type Component, createMemo, ErrorBoundary, Show } from "solid-js";

import { useRouteDataError } from "./base";

import { handledErrors } from "{{ createImport 'lib' 'ssr/errors' }}";
import { errorPages } from "{{ createImport 'libPages' 'errors' }}";

/**
 * A route-level error boundary that renders the nearest `error.<ext>`.
 *
 * Validation and data loading belong to the page data handler;
 * this boundary surfaces loader failures (FetchError, HTTPError)
 * and other operational errors to the route's error file.
 * */
export const withOperationalErrorBoundary = (
  key: string,
  Page: Component<RouteSectionProps>,
) => {
  return function PageErrorBoundary(props: RouteSectionProps) {
    const params = useParams();
    const location = useLocation();
    const routeData = useRouteDataError();

    const fallback = (error: unknown, reset: () => void) => {
      // biome-ignore lint/suspicious/noExplicitAny: error pages are user components with framework-specific props
      const ErrorPage = errorPages[key] as any;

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

      return (
        <ErrorPage
          kind={kind}
          error={error}
          reset={reset}
          params={params}
          query={parseSearchParams(location.search)}
        />
      );
    };

    /**
     * The page must render while its route data is still pending,
     * otherwise a redirect discovered during render misses the SSR shell.
     * So a rejected preload cannot surface through Suspense -
     * and the page may never read that promise at all.
     * `routeError` turns that rejection into a render decision:
     * show the route's error file, unless its `reset` dismissed it.
     * */
    const routeError = createMemo(() => {
      return routeData?.dismissed()
        ? undefined
        : (routeData?.error() ?? undefined);
    });

    return (
      <Show
        when={routeError()}
        fallback={
          <ErrorBoundary fallback={fallback}>
            <Page {...props} />
          </ErrorBoundary>
        }
      >
        {(error) => fallback(error(), () => routeData?.dismiss())}
      </Show>
    );
  };
};
