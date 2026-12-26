declare module "{{ createImport 'libCore' }}" {
  import type { PageRouteSerialized, RoutePathMethods } from "kosmojs";
  export type ParamsMap = {
    index: {};
    users: {};
    "users/[id]": { id: number };
    "search/{query}": { query?: string };
    "files/{...path}": { path: Array<string> };
  };
  export type StaticParamsMap = {
    index: [];
    users: [];
    "users/[id]": [id: number];
    "search/{query}": [query?: string];
    "files/{...path}": [path: Array<string>];
  };
  export type QueryMap = {
    index: Record<string, unknown>;
    users: { page: number; active?: boolean } & { [key: string]: unknown };
    "users/[id]": { tab?: "profile" | "posts" } & { [key: string]: unknown };
    "search/{query}": Record<string, unknown>;
    "files/{...path}": Record<string, unknown>;
  };
  export type NavigationTarget =
    | ["index"]
    | ["users"]
    | ["users/[id]", id: number]
    | ["search/{query}", query?: string]
    | ["files/{...path}", path: Array<string>];
  export type ApiParamsMap = {
    users: [];
    "users/[id]": [id: number];
    posts: [];
    mismatch: [id: string];
  };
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
  export type ParamsMap = {
    index: {};
    users: {};
    "users/[id]": { id: number };
    "search/{query}": { query?: string };
    "files/{...path}": { path: Array<string> };
  };
  export type StaticParamsMap = {
    index: [];
    users: [];
    "users/[id]": [id: number];
    "search/{query}": [query?: string];
    "files/{...path}": [path: Array<string>];
  };
  export type QueryMap = {
    index: Record<string, unknown>;
    users: { page: number; active?: boolean } & { [key: string]: unknown };
    "users/[id]": { tab?: "profile" | "posts" } & { [key: string]: unknown };
    "search/{query}": Record<string, unknown>;
    "files/{...path}": Record<string, unknown>;
  };
  export type LoaderDataMap = {
    index: undefined;
    users: { total: number; items: Array<{ id: number; name: string }> };
    "users/[id]": { id: number; name: string; roles: Array<"admin" | "user"> };
    "search/{query}": Array<{ id: number; title: string }>;
    "files/{...path}": { path: Array<string>; size: number };
  };
  export type NavigationTarget =
    | ["index"]
    | ["users"]
    | ["users/[id]", id: number]
    | ["search/{query}", query?: string]
    | ["files/{...path}", path: Array<string>];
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

declare module "{{ createImport 'libFetch' 'types' }}" {
  export type ResponseT = {
    users: {
      GET: { total: number; items: Array<{ id: number; name: string }> };
    };
    "users/[id]": {
      GET: { id: number; name: string; roles: Array<"admin" | "user"> };
    };
    posts: {
      POST: { ok: boolean };
    };
    mismatch: {
      GET: { id: string };
    };
  };
}

declare module "{{ createImport 'pages' 'error.svelte' }}" {
  import type { Component } from "svelte";
  const component: Component<any, Record<string, unknown>, string>;
  export default component;
}
