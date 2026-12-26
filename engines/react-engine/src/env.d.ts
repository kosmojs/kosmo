declare module "{{ createImport 'libCore' }}" {
  import type { PageRouteSerialized, RoutePathMethods } from "kosmojs";
  export type NavigationTarget = [""];
  export const base: string;
  export const pageRouteMap: Record<string, PageRouteSerialized & RoutePathMethods<[]>>;
}

declare module "{{ createImport 'lib' 'app' }}" {
  import type { JSX } from "react";
  export const AppProvider: (o: { children: JSX.Element }) => JSX.Element;
}

declare module "{{ createImport 'lib' 'router' }}" {
  export * from "#/templates/lib/router"
  export { default } from "#/templates/lib/router"
}

declare module "{{ createImport 'lib' 'components/Link' }}" {
  export * from "#/templates/lib/components/Link";
  export { default } from "#/templates/lib/components/Link";
}

declare module "{{ createImport 'libPages' 'base' }}" {
}

declare module "{{ createImport 'libPages' 'errors' }}" {
  export const errorPages: Record<string, unknown>;
}

declare module "{{ createImport 'libPages' 'types' }}" {
  export type ParamsMap = Record<string, unknown>;
  export type StaticParamsMap = Record<string, unknown>;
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

declare module "{{ createImport 'pages' 'error.tsx' }}" {
  import type { PageErrorProps } from "kosmojs";
  import type { ComponentType } from "react";
  const component: ComponentType<PageErrorProps>;
  export default component;
}
