declare module "{{ createImport 'lib' 'ssr/errors' }}" {
  export const handledErrors: WeakMap<object, true>;
}

declare module "{{ createImport 'libCore' }}" {
  import type { PageRouteSerialized, RoutePathMethods } from "kosmojs";
  export type LinkProps = [""];
  export const base: string;
  export const pageRouteMap: Record<string, PageRouteSerialized & RoutePathMethods<[]>>;
}

declare module "{{ createImport 'lib' 'app' }}" {
  import type { Component } from "svelte";
  export const AppProvider: Component;
}

declare module "{{ createImport 'lib' 'router' }}" {
  export * from "#/templates/lib/router";
  export { default } from "#/templates/lib/router";
}

declare module "{{ createImport 'libPages' 'base' }}" {
}

declare module "{{ createImport 'libPages' 'errors' }}" {
  export const errorPages: Record<string, unknown>;
}

declare module "{{ createImport 'libPages' 'types' }}" {
  export type ParamsMap = Record<string, unknown>;
  export type QueryMap = Record<string, unknown>;
  export type LoaderDataMap = Record<string, unknown>;
}

declare module "{{ createImport 'libPages' }}" {
  export * from "#/templates/lib/pages/index";
}

declare module "{{ createImport 'libEntry' 'client' }}" {
  import type { RawRoute } from "#/templates/lib/base";
  export * from "#/templates/lib/csr";
  export { default } from "#/templates/lib/csr";
  export const createRoutes: () => Array<RawRoute>;
}

declare module "{{ createImport 'libEntry' 'server' }}" {
  export * from "#/templates/lib/ssr";
  export { default } from "#/templates/lib/ssr";
  export const createRoutes: () => [];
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
