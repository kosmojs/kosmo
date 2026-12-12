/**
 * Operational errors an error file rendered during the current request.
 *
 * Shared by the framework error boundaries and the SSR fallback.
 * A WeakMap releases the entry when the request's error is no longer reachable.
 * */
export const handledErrors = new WeakMap<object, true>();
