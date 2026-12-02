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
  import type { JSX } from "react";
  export const AppProvider: (o: { children: JSX.Element }) => JSX.Element;
}

declare module "{{ createImport 'lib' 'router' }}" {
  import type { JSX, ComponentType } from "react";
  import type { RouteObject } from "react-router";
  import type { RouterFactoryReturn } from "@kosmojs/core";
  import { createRouterFactory } from "@kosmojs/core/generators";

  export const createRouters: (
    routes: Array<RouteObject>,
    assets: { app: ComponentType },
  ) => {
    clientRouter: () => RouterFactoryReturn<Promise<JSX.Element>>;
    serverRouter: (url: URL) => RouterFactoryReturn<Promise<JSX.Element>>;
  }

  export default createRouterFactory<RouteObject, Promise<JSX.Element>>();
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
  import type { JSX } from "react";
  import type { RouterFactoryReturn } from "@kosmojs/core";
  import { clientRenderFactory } from "@kosmojs/core/generators";

  export const createRoutes: (opt?: { withPreload?: boolean }) => [];

  export const hydrate: (
    r: () => RouterFactoryReturn<Promise<JSX.Element>>,
    e: HTMLElement,
  ) => Promise<void>;

  export const mount: (
    r: () => RouterFactoryReturn<Promise<JSX.Element>>,
    e: HTMLElement,
  ) => Promise<void>;

  export default clientRenderFactory();
}

declare module "{{ createImport 'libEntry' 'server' }}" {
  import type { JSX } from "react";

  import type {
    renderToString as renderToStringOrig,
    renderToReadableStream,
  } from "react-dom/server";

  import type {
    RenderToStringWrapper,
    RenderToStreamWrapper,
    RouterFactoryReturn,
  } from "@kosmojs/core";

  import { serverRenderFactory } from "@kosmojs/core/generators";

  export const createRoutes: (o?: { withPreload?: boolean }) => [];

  export const renderToString: RenderToStringWrapper<
    () => RouterFactoryReturn<Promise<JSX.Element>>,
    Parameters<renderToStringOrig>[1]
  >;

  export const renderToStream: RenderToStreamWrapper<
    () => RouterFactoryReturn<Promise<JSX.Element>>,
    Parameters<renderToReadableStream>[1]
  >;

  export default serverRenderFactory();
}

declare module "{{ createImport 'lib' 'pageSamples/404.tsx' }}" {
  import type { ComponentType } from "react";
  const component: ComponentType;
  export default component;
}
