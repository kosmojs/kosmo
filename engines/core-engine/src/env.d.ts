declare module "{{ createImport 'libCore' }}" {
  export type ParamsMap = Record<string, Record<string, unknown>>;
  export type QueryMap = Record<string, Record<string, unknown>>;
  export type StaticParamsMap = Record<string, readonly unknown[]>;
}

declare module "{{ createImport 'lib' 'sidecar' }}" {
  export * from "#/templates/lib/sidecar";
}

declare module "{{ createImport 'lib' 'ssr/store' }}" {
  export const store: AsyncLocalStorage;
}
