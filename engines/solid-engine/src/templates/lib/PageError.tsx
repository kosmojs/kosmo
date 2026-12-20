import {
  type RouteSectionProps,
  useLocation,
  useParams,
} from "@solidjs/router";
import { isOperationalError, parseSearchParams } from "kosmojs";
import {
  type Accessor,
  type Component,
  Errored,
  Loading,
  useContext,
} from "solid-js";

import { LoaderDataContext } from "./base";

import { handledErrors } from "{{ createImport 'lib' 'ssr/errors' }}";
import { errorPages } from "{{ createImport 'libPages' 'errors' }}";

/**
 * Observes the page loader data so a rejection reaches the route's error file
 * even when the page component never reads `useLoaderData`.
 * */
const DataProbe = (props: { data: Accessor<unknown> }) => {
  return <>{props.data() === undefined ? null : null}</>;
};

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
    const routeData = useContext(LoaderDataContext);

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

    return (
      <Errored fallback={(error, reset) => fallback(error(), reset)}>
        {routeData && (
          <Loading fallback={null}>
            <DataProbe data={routeData} />
          </Loading>
        )}
        <Page {...props} />
      </Errored>
    );
  };
};
