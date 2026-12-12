import { ErrorBoundary, type JSX } from "solid-js";
import { useLocation, useParams } from "@solidjs/router";

import { errorPages } from "{{ createImport 'libPages' 'errors' }}";
import { validationSchemas } from "{{ createImport 'libPages' 'schemas' }}";
import { handledErrors } from "{{ createImport 'lib' 'ssr/errors' }}";
import { isOperationalError, parseSearchParams, validatePage } from "./base";

type PageGuardProps = {
  name: string;
  params: Record<string, unknown>;
  /** layouts have no page contract of their own */
  validate: boolean;
  children: JSX.Element;
};

/**
 * Runs the route contract inside the boundary.
 * `preload` validates first, so this is the render-time safety net
 * and the point where the failure becomes synchronous for the boundary.
 * */
const PageGuard = (props: PageGuardProps) => {
  const location = useLocation();

  if (props.validate) {
    validatePage(validationSchemas[props.name], {
      params: { ...props.params },
      query: parseSearchParams(location.search),
    });
  }

  return props.children;
};

/**
 * A route-level error boundary that renders the nearest `error.<ext>`.
 *
 * Only operational errors (ValidationError, FetchError, HTTPError) are shown;
 * a rendering bug is rethrown, so it reaches the error boundary above it.
 * */
export const withOperationalErrorGuard = (
  Page: any,
  name: string,
  validate = true,
  key = name,
) => {
  return function PageGuardFactory(props: any) {
    const params = useParams();
    const location = useLocation();

    return (
      <ErrorBoundary
        fallback={(error, reset) => {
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
        }}
      >
        <PageGuard
          name={name}
          params={params}
          validate={validate}
        >
          <Page {...props} />
        </PageGuard>
      </ErrorBoundary>
    );
  };
};
