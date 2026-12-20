declare module "virtual:kosmo/backend-app" {
  import type { FetchApp, NodeApp } from "kosmojs";
  const backend: FetchApp | NodeApp | undefined;
  export default backend;
}

declare module "{{ createImport 'entry' 'server' }}" {
  import type { SSRSetup } from "kosmojs";
  const app: SSRSetup;
  export default app;
}

declare module "{{ createImport 'libCore' }}" {
  export const base: string;
  export const backendBase: string;
  export const backendAliasPatterns: Array<string>;
}

declare module "{{ createImport 'lib' 'ssr' }}" {
  import type { SSRRenderWrapper } from "kosmojs";
  export const renderWrapper: SSRRenderWrapper;
}

declare module "{{ createImport 'lib' 'ssr/errors' }}" {
  import type { createRouteErrors } from "kosmojs/ssr";
  export const routeErrors: ReturnType<typeof createRouteErrors>;
}

declare module "{{ createImport 'lib' 'ssr/routes' }}" {
  export const routeMap: Array<{ pathPattern: string, renderMode: string }>;
}

declare module "{{ createImport 'lib' 'ssr/store' }}" {
  import type { AsyncLocalStorage } from "node:async_hooks";
  import type { RequestContext } from "kosmojs/fetch/transport";
  export const store: AsyncLocalStorage<RequestContext>;
}
