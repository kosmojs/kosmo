declare module "{{ createImport 'libCore' 'ssr' }}" {
  export const handledErrors: WeakMap<object, true>;
}

declare module "{{ createImport 'libCore' }}" {
  import type { PageRouteSerialized, RoutePathMethods } from "#/templates/lib/base";
  export type LinkProps = [""];
  export const base: string;
  export const pageRouteMap: Record<string, PageRouteSerialized & RoutePathMethods<[]>>;
}

declare module "{{ createImport 'lib' 'app' }}" {
  import type { Component } from "svelte";
  export const AppProvider: Component;
}

declare module "{{ createImport 'lib' 'pages:base' }}" {
}

declare module "{{ createImport 'lib' 'pages:errors' }}" {
  export const errorPages: Record<string, unknown>;
}

declare module "{{ createImport 'lib' 'pages:schemas' }}" {
  import type { PageValidationSchemas } from "#/templates/lib/base";
  export const validationSchemas: Record<string, PageValidationSchemas | undefined>;
}

declare module "{{ createImport 'lib' 'pages:types' }}" {
  export type ParamsMap = Record<string, unknown>;
  export type QueryMap = Record<string, unknown>;
}

declare module "{{ createImport 'lib' 'pages' }}" {
  export * from "#/templates/lib/pages.ts";
}

declare module "{{ createImport 'lib' 'router' }}" {
  import {
    createRouterFactory,
    type RouterFactoryReturn,
    type AnyComponent,
    type RawRoute,
    type Route,
    type RouteComponent,
  } from "#/templates/lib/base";

  export const createRouters: (
    routes: Array<RawRoute>,
    assets: { app: AnyComponent },
  ) => {
    clientRouter: () => RouterFactoryReturn<Promise<RouteComponent>>;
    serverRouter: (url: URL) => RouterFactoryReturn<Promise<RouteComponent>, {
      route: Route,
    }>;
  }

  export default createRouterFactory<
    RawRoute,
    Promise<RouteComponent>,
    { server: { route: Route } }
  >();
}

declare module "{{ createImport 'libEntry' 'client' }}" {
  import {
    clientRenderFactory,
    type RawRoute,
    type RouteComponent,
    type RouterFactoryReturn,
  } from "#/templates/lib/base";

  export const createRoutes: () => Array<RawRoute>;

  export const hydrate: (
    r: () => RouterFactoryReturn<Promise<RouteComponent>>,
    e: HTMLElement,
  ) => Promise<void>;

  export const mount: (
    r: () => RouterFactoryReturn<Promise<RouteComponent>>,
    e: HTMLElement,
  ) => Promise<void>;

  export default clientRenderFactory();
}

declare module "{{ createImport 'libEntry' 'server' }}" {
  import {
    serverRenderFactory,
    type RenderToStringWrapper,
    type RouterFactoryReturn,
    type RawRoute,
    type Route,
    type RouteComponent,
  } from "#/templates/lib/base";

  export const createRoutes: () => Array<RawRoute>;

  export const renderToString: RenderToStringWrapper<
    () => RouterFactoryReturn<Promise<RouteComponent>, { route: Route }>
  >;

  export default serverRenderFactory<false>();
}

declare module "{{ createImport 'lib' 'pageSamples/404.svelte' }}" {
  import type { Component } from "svelte";
  const component: Component;
  export default component;
}

declare module "{{ createImport 'pages' '404.svelte' }}" {
  import type { Component } from "svelte";
  const component: Component;
  export default component;
}
