declare module "virtual:kosmo/backend-app" {
  import type { FetchApp, NodeApp } from "@kosmojs/core";
  const backend: FetchApp | NodeApp | undefined;
  export default backend;
}

declare module "{{ createImport 'entry' 'server' }}" {
  import type { SSRSetup } from "@kosmojs/core";
  const app: SSRSetup;
  export default app;
}

declare module "{{ createImport 'libCore' }}" {
  export const base: string;
  export const backendBase: string;
  export const backendAliasPatterns: Array<string>;
}

declare module "{{ createImport 'libCore' 'ssr' }}" {
  export const handledErrors: WeakMap<object, true>;
  export const ssrOrigin: string;
  export const redirectCodes: Array<number>;
}

declare module "{{ createImport 'libCore' 'ssr-store' }}" {
  import type { AsyncLocalStorage } from "node:async_hooks";
  export type RequestContext = {
    headers?: HeadersInit;
    tsqClient?: unknown;
    error?: unknown;
  };
  export const store: AsyncLocalStorage<RequestContext>;
}

declare module "{{ createImport 'libEntry' 'server' }}" {
  import type { SSRRenderWrapper } from "@kosmojs/core";
  export const renderWrapper: SSRRenderWrapper;
}

declare module "{{ createImport 'lib' '@ssr/routes' }}" {
  export const routeMap: Array<{ pathPattern: string, renderMode: string }>;
}
