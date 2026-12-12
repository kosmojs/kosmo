declare module "virtual:kosmo/env" {
  export const command: "serve" | "build";
}

declare module "{{ createImport 'libApi' }}" {
  export * from "#/templates/lib/api/index";
}

declare module "{{ createImport 'libApi' 'dev' }}" {
  export * from "#/templates/lib/api/dev";
}

declare module "{{ createImport 'libApi' 'factory' }}" {
  export * from "#/templates/lib/api/factory";
  export { default } from "#/templates/lib/api/factory";
}

declare module "{{ createImport 'libApi' 'routes' }}" {
  import type { RouteSource } from "@kosmojs/core/api";

  export type RouteMap = Record<
    string,
    {
      paramsDefaults: Array<unknown>;
      paramsMappings: Array<[string, unknown, boolean]>;
      cascadingState: {};
    }
  >;

  export const routeSources: Array<RouteSource<never>> = [];
}

declare module "{{ createImport 'api' 'use' }}" {
  export * from "#/templates/src/route/use";
}

declare module "{{ createImport 'api' 'app' }}" {
  import type { App } from "#/templates/lib/api/app";
  const app: App;
  export default app;
}
