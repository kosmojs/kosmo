import type { RequestContext } from "@kosmojs/core/fetch/transport";

import { handledErrors } from "{{ createImport 'lib' 'ssr/errors' }}";
import { store } from "{{ createImport 'lib' 'ssr/store' }}";
import { renderWrapper } from "{{ createImport 'libEntry' 'server' }}";

export { default as backendApp } from "virtual:kosmo/backend-app";

export { default as ssrApp } from "{{ createImport 'entry' 'server' }}";
/**
 * Re-exported so the SSR server reads the same map the framework boundaries write to -
 * the server and app bundles each have their own module instance.
 * */
export { handledErrors };

/**
 * Wrap a render call, making the given context visible to every component
 * */
export const withSsrContext = <T>(
  context: RequestContext,
  render: () => T,
): T => {
  return store.run(context, () => renderWrapper(context, render));
};

export const errorProvider = () => {
  const error = store.getStore()?.error;
  // An error file rendered the failure - keep the HTML instead of punting to CSR.
  return error && typeof error === "object" && handledErrors.has(error)
    ? undefined
    : error;
};
