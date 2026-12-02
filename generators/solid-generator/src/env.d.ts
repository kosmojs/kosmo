declare module "{{ createImport 'libCore' 'ssr' }}" {
  export const handledErrors: WeakMap<object, true>;
}

declare module "{{ createImport 'libCore' }}" {
  import type { PageRouteSerialized, RoutePathMethods } from "@kosmojs/core";
  export type LinkProps = [""];
  export const base: string;
  export const pageRouteMap: Record<string, PageRouteSerialized & RoutePathMethods<[]>>;
}

declare module "{{ createImport 'lib' 'app' }}" {
  import type { ParentComponent } from "solid-js";
  export const AppProvider: ParentComponent;
}

declare module "{{ createImport 'lib' 'router' }}" {
  import type { JSX, ParentComponent } from "solid-js";
  import type { RouteDefinition } from "@solidjs/router";
  import type { RouterFactoryReturn } from "@kosmojs/core";
  import { createRouterFactory } from "@kosmojs/core/generators";

  export const createRouters: (
    routes: Array<RouteDefinition>,
    assets: { app: ParentComponent, url?: URL },
  ) => {
    clientRouter: () => RouterFactoryReturn<JSX.Element>;
    serverRouter: (url: URL) => RouterFactoryReturn<JSX.Element>;
  }

  export default createRouterFactory<RouteDefinition, JSX.Element>();
}

declare module "{{ createImport 'lib' 'pages:base' }}" {
}

declare module "{{ createImport 'lib' 'pages:errors' }}" {
  export const errorPages: Record<string, unknown>;
}

declare module "{{ createImport 'lib' 'pages:schemas' }}" {
  import type { PageValidationSchemas } from "@kosmojs/core";
  export const validationSchemas: Record<string, PageValidationSchemas | undefined>;
}

declare module "{{ createImport 'lib' 'pages:types' }}" {
  export type ParamsMap = Record<string, unknown>;
  export type QueryMap = Record<string, unknown>;
}

declare module "{{ createImport 'lib' 'pages' }}" {
  export * from "#/templates/lib/pages.ts";
}

declare module "{{ createImport 'libEntry' 'client' }}" {
  import type { JSX } from "solid-js";
  import type { RouterFactoryReturn } from "@kosmojs/core";
  import { clientRenderFactory } from "@kosmojs/core/generators";

  export const createRoutes: (opt?: { withPreload?: boolean }) => [];

  export const hydrate: (
    r: () => RouterFactoryReturn<JSX.Element>,
    e: HTMLElement,
  ) => Promise<void>;

  export const mount: (
    r: () => RouterFactoryReturn<JSX.Element>,
    e: HTMLElement,
  ) => Promise<void>;

  export default clientRenderFactory();
}

declare module "{{ createImport 'libEntry' 'server' }}" {
  import type { JSX } from "solid-js";

  import type {
    renderToStringAsync,
    renderToStream as renderToStreamOrig,
  } from "solid-js/web";

  import type {
    RenderToStringWrapper,
    RenderToStreamWrapper,
    RouterFactoryReturn,
  } from "@kosmojs/core";

  import { serverRenderFactory } from "@kosmojs/core/generators";

  export const createRoutes: (opt?: { withPreload?: boolean }) => [];

  export const renderToString: RenderToStringWrapper<
    () => RouterFactoryReturn<JSX.Element>,
    Parameters<renderToStringAsync>[1]
  >;

  export const renderToStream: RenderToStreamWrapper<
    () => RouterFactoryReturn<JSX.Element>,
    Parameters<renderToStreamOrig>[1]
  >;

  export default serverRenderFactory();
}

declare module "{{ createImport 'lib' 'pageSamples/404.tsx' }}" {
  import type { Component } from "solid-js";
  const component: Component;
  export default component;
}
