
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

declare module "{{ createImport 'lib' 'ssr/errors' }}" {
  export const handledErrors: WeakMap<object, true>;
}

declare module "{{ createImport 'lib' 'ssr/routes' }}" {
  export const routeMap: Array<{ pathPattern: string, renderMode: string }>;
}

declare module "{{ createImport 'lib' 'ssr/store' }}" {
  import type { AsyncLocalStorage } from "node:async_hooks";
  import type { RequestContext } from "@kosmojs/core/fetch/transport";
  export const store: AsyncLocalStorage<RequestContext>;
}

declare module "{{ createImport 'libEntry' 'server' }}" {
  import type { SSRRenderWrapper } from "@kosmojs/core";
  export const renderWrapper: SSRRenderWrapper;
}
