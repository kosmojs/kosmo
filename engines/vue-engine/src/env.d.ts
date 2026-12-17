declare module "{{ createImport 'lib' 'ssr/errors' }}" {
  export const handledErrors: WeakMap<object, true>;
}

declare module "{{ createImport 'libCore' }}" {
  import type { PageRouteSerialized, RoutePathMethods } from "#/templates/lib/base";
  export type LinkProps = [""];
  export const base: string;
  export const pageRouteMap: Record<string, PageRouteSerialized & RoutePathMethods<[]>>;
}

declare module "{{ createImport 'lib' 'app' }}" {
  import type { Plugin } from "vue";
  export const appProvider: Plugin;
}

declare module "{{ createImport 'lib' 'router' }}" {
  export * from "#/templates/lib/router"
  export { default } from "#/templates/lib/router"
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
  export * from "#/templates/lib/csr";
  export { default } from "#/templates/lib/csr";
  export const createRoutes: () => [];
}

declare module "{{ createImport 'libEntry' 'server' }}" {
  export * from "#/templates/lib/ssr";
  export { default } from "#/templates/lib/ssr";
  export const createRoutes: () => [];
}

declare module "{{ createImport 'lib' 'pageSamples/404.vue' }}" {
  import type { DefineComponent } from "vue";
  const component: DefineComponent;
  export default component;
}
