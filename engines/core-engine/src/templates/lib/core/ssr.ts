/**
 * Operational errors an error file rendered during the current request.
 *
 * Shared by the framework error boundaries and the SSR fallback.
 * A WeakMap releases the entry when the request's error is no longer reachable.
 * */
export const handledErrors = new WeakMap<object, true>();

/**
 * Origin used to absolutize the relative URLs the client produces.
 * */
export const ssrOrigin = "http://ssr.local";

export const redirectCodes = [
  // Moved Permanently
  301,
  // Found (temporary)
  302,
  // See Other (redirect after POST)
  303,
  // Temporary Redirect (preserves method)
  307,
  // Permanent Redirect (preserves method)
  308,
];
