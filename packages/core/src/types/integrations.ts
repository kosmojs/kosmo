import type { PluginOption } from "vite";

import type {
  ApiRoute,
  BACKENDS,
  FRONTENDS,
  PageRoute,
  ViteConfig,
} from "@kosmojs/core";

import type { EngineSignature } from "./engines";

type FrontendStack = keyof typeof FRONTENDS;
type BackendStack = keyof typeof BACKENDS;

export type VitestOptions<T extends "backend" | "frontend" | "sidecar"> = {
  // Custom Vite settings to use specifically for testing
  viteConfig?: ViteConfig;

  // Vitest engine to use instead of the default one.
  engine?: EngineSignature;

  /**
   * Environment variables for the test processes.
   *
   * Applied to the test worker and, when the frontend harness serves SSR,
   * to the server child process as well. Values here override env files;
   * a variable already exported in the shell wins over both.
   *
   * These are runtime values: they are never inlined into the client bundle.
   * */
  env?: Record<string, string>;

  /**
   * Files run before each test file in the worker.
   *
   * Relative to the project root. The SSR server is a separate process and
   * does not run them - use `env` for values it needs.
   * */
  setupFiles?: Array<string>;
} & (T extends "frontend"
  ? {
      /**
       * Whether the harness should serve an SSR-enabled folder with SSR.
       * Defaults to false: the dev server starts much faster,
       * and a browser renders the same page from either server.
       * Set to true to assert on the server-rendered HTML itself,
       * e.g. parsing responses with a lightweight tool like Cheerio
       * instead of driving a full browser like Playwright.
       * */
      ssr?: boolean;
    }
  : {}) &
  (T extends "sidecar"
    ? {}
    : {
        /**
         * Seeding test files is enabled by default.
         *
         * Set `seed: false` to disable seeding and write test files by hand.
         * Or provide a map of patterns to seed only specific routes.
         *
         * NOTE: `name` and `path` are reserved keys;
         * if you need to use either one as a pattern, add a suffix:
         *  - "name/*"
         *  - "name/**"
         *
         * do not seed user routes:
         *   seed: {
         *     "user/**": false,
         *   }
         *
         * seed only user routes:
         *   seed: {
         *     "user/**": true,
         *     "**": false,
         *   }
         *
         * use custom template for user routes:
         *
         *   import * as templates from "./test/templates";
         *
         *   seed: {
         *     "user/**": templates.users,
         *   }
         * */
        seed?:
          | boolean
          | {
              /**
               * By default seededtest files are named `index.test.ts`.
               * Use `name` option to name seeded files differently,
               * e.g. `name: "route.test.ts"` or `name: "route.spec.ts"`.
               * */
              name?: string;

              /**
               * By default test files are seeded and loaded from a path sibling to route file,
               * e.g.: `api/<route>/index.test.ts`.
               * Use path to seed into a different dir,
               * e.g. set `path: "test"` to seed into `test/api/<route>/index.test.ts`.
               * Relative to the source folder's root.
               * */
              path?: string;

              /**
               * Patterns to enable/disable testing per-route basis,
               * or to use custom seeding templates for select routes.
               * */
              [key: string]:
                | boolean
                | string
                | ((r: T extends "backend" ? ApiRoute : PageRoute) => string);
            };
      });

export type FrontendOptions = {
  stack: FrontendStack | { name: FrontendStack; plugin: PluginOption };
  base: string;
  ssr?: boolean | SSROptions | { engine?: EngineSignature };
  ssg?: boolean | { engine?: EngineSignature };
  tanstack?: { query?: boolean };
  test?: boolean | VitestOptions<"frontend">;
  templates?: Record<string, string>;
  engine?: EngineSignature;
  viteConfig?: ViteConfig;
};

export type BackendOptions = {
  stack: BackendStack | { name: BackendStack };
  base: string;

  test?: boolean | VitestOptions<"backend">;

  openapi?: OpenAPIOptions | { engine?: EngineSignature };

  /**
   * Maps custom URLs to existing named routes.
   *
   * The key is the URL to be served (must be absolute and wont be prefixed by the router's base).
   * The value is the name of the route that should handle the request.
   *
   * If the route includes dynamic segments (e.g. `[id]`),
   * they must exactly match the parameter names expected by the target route.
   * Positions may differ, but presence and name/kind must match exactly.
   * Otherwise, the request may result in a 404.
   *
   * Example:
   *   alias: {
   *     "/feed.xml": "rssFeed",        // served at /feed.xml, handled by "rssFeed" route
   *     "/members/[id]": "users/[id]", // params must match exactly
   *   }
   * */
  alias?: Record<
    string, // Absolute public URL (not prefixed by router's base)
    string // Name of the route to handle the URL
  >;

  templates?: Record<string, string>;
  engine?: EngineSignature;
  viteConfig?: ViteConfig;
};

export type SidecarOptions = {
  serve: boolean;
  test?: boolean | VitestOptions<"sidecar">;
  viteConfig?: ViteConfig;
};

export type SSROptions = {
  /**
   * renderMode defaults to "string" for all routes.
   * To use streaming SSR for all routes, set `renderMode: "stream"`.
   * To use streaming for only some routes, match them by glob pattern:
   *
   *   renderMode: {
   *     "docs/*": "stream",
   *   }
   *
   * "docs/*" matches only routes directly under docs; use "docs/**" to match
   * routes at any level. Unmatched routes fall back to "string".
   *
   * Patterns can also be combined to invert the default - opt specific routes
   * into "string", then stream everything else:
   *
   *   renderMode: {
   *     "users/**": "string",
   *     "**": "stream",
   *   }
   *
   * When a route matches multiple patterns, the first match wins - order keys
   * from specific to general.
   *
   * Note: key order follows object insertion order, which does not hold for integer-like keys -
   * a pattern starting with a numeric segment, eg. "2024/**",
   * is hoisted to the front by the JS engine and will match before any pattern written above it.
   * Prefix such patterns with "./" to keep them ordered as written, eg. "./2024/**".
   * The "./" is stripped when matching.
   * */
  renderMode?: "string" | "stream" | Record<string, "string" | "stream">;
};

export type OpenAPIOptions = {
  outfile: string;
  openapi: `3.1.${number}`;
  info: {
    title: string;
    version: string;
    summary?: string;
    description?: string;
    termsOfService?: string;
    contact?: {
      name?: string;
      url?: string;
      email?: string;
    };
    license?: {
      name: string;
      identifier?: string;
      url?: string;
    };
  };
  servers: Array<{
    url: string;
    description?: string;
  }>;
};
