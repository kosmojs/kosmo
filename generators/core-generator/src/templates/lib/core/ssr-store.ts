import { AsyncLocalStorage } from "node:async_hooks";

export type RequestContext = {
  headers?: HeadersInit;
  tsqClient?: unknown;
  error?: unknown;
};

/**
 * Request-scoped context store.
 * */
export const store = new AsyncLocalStorage<RequestContext>();
