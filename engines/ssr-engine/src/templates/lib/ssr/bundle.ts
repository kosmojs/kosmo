import { operationalErrorStatus } from "kosmojs";
import type { RequestContext } from "kosmojs/fetch/transport";
import type { RouteErrors } from "kosmojs/ssr";

import { routeErrors } from "{{ createImport 'lib' 'ssr/errors' }}";
import { store } from "{{ createImport 'lib' 'ssr/store' }}";
import { renderWrapper } from "{{ createImport 'lib' 'ssr' }}";

export { default as backendApp } from "virtual:kosmo/backend-app";

export { default as ssrApp } from "{{ createImport 'entry' 'server' }}";

/**
 * Wrap a render call, making the given context visible to every component
 * */
export const withSsrContext = <T>(
  context: RequestContext,
  render: () => T,
): T => {
  return store.run(context, () => renderWrapper(context, render));
};

/**
 * Wrap a render call, recording its route errors into `errors`.
 * A context of its own, apart from the request store above.
 * */
export const withRouteErrors = <T>(errors: RouteErrors, render: () => T): T => {
  return routeErrors.run(errors, render);
};

/**
 * What the server answers once a render recorded its errors:
 * - an error file rendered an error - the page keeps its HTML, with the error's status;
 * - the route failed with nothing to render it - the request fails;
 * - neither - the page rendered.
 *
 * Read in the app bundle: errors are classified by the classes the app throws,
 * which the server's own copy of kosmojs may not share.
 * */
export const resolveRenderOutcome = (
  errors: RouteErrors,
): { status: number } | { error: unknown } | undefined => {
  if (errors.handled !== undefined) {
    return { status: operationalErrorStatus(errors.handled.error) };
  }
  if (errors.failed !== undefined) {
    return { error: errors.failed.error };
  }
  return undefined;
};
