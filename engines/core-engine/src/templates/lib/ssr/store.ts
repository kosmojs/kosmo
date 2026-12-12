import { AsyncLocalStorage } from "node:async_hooks";

import type { RequestContext } from "@kosmojs/core/fetch/transport";

/**
 * Request-scoped context store.
 * */
export const store = new AsyncLocalStorage<RequestContext>();
