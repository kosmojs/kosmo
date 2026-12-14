import {
  createMemo,
  createResource,
  createSignal,
  ErrorBoundary,
  Show,
} from "solid-js";
import { useLocation, useParams } from "@solidjs/router";

import { errorPages } from "{{ createImport 'libPages' 'errors' }}";
import { handledErrors } from "{{ createImport 'lib' 'ssr/errors' }}";
import {
  isOperationalError,
  parseSearchParams,
} from "./base";

/**
 * A route-level error boundary that renders the nearest `error.<ext>`.
 *
 * Validation happens in the route loader;
 * this boundary surfaces loader failures (FetchError, HTTPError)
 * and other operational errors to the route's error file.
 * */
export const withOperationalErrorBoundary = (Page: any, key: string) => {
  return function PageErrorBoundary(props: any) {
    const params = useParams();
    const location = useLocation();

    const fallback = (error: unknown, reset: () => void) => {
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

    const [dismissed, setDismissed] = createSignal(false);

    /**
     * Solid Router only surfaces a preload rejection when its `data` is read.
     * Observe it here without suspending the page:
     * rendering the page immediately keeps a redirect discovered
     * while it resolves inside the SSR shell, where the response status can still change.
     * A rejected loader replaces the page with the route's error file instead.
     * */
    const [data] = createResource(
      () => props.data,
      (value) => value,
    );

    /**
     * The page must render while its route data is still pending,
     * otherwise a redirect discovered during render misses the SSR shell.
     * So a rejected preload cannot surface through Suspense -
     * and the page may never read that promise at all.
     * `routeError` turns that rejection into a render decision:
     * show the route's error file, unless its `reset` dismissed it.
     * */
    const routeError = createMemo(() => {
      return dismissed() ? undefined : data.error;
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
        {(error) => fallback(error(), () => setDismissed(true))}
      </Show>
    );
  };
};
