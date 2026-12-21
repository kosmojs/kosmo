import type {
  ApiRoute,
  BACKENDS,
  FRONTENDS,
  PageRoute,
  ViteConfig,
} from "kosmojs";
import type { PluginOption } from "vite";

import type { ValidationMessages } from "../typebox/types";
import type { EngineSignature } from "./engines";

type FrontendStack = keyof typeof FRONTENDS;
type BackendStack = keyof typeof BACKENDS;

export type VitestOptions<T extends "backend" | "frontend" | "sidecar"> = {
  // Custom Vite settings to use specifically for testing
  viteConfig?: ViteConfig;

  // Vitest engine to use instead of the default one.
  engine?: EngineSignature;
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

export type TypeboxOptions = {
  /**
   * Localized validation messages and project wording.
   *
   * Keys are language codes; each language maps validation message codes to
   * format strings compatible with `node:util.format`, allowing placeholders
   * like `%s` or `%d` to interpolate parameters.
   * An empty language object uses every default message for that language.
   *
   * `default` is used when no cookie is present (default: "en").
   * `cookie` names the cookie read on backend and frontend (default: "lang").
   *
   * @example
   * messages: {
   *   en: {},
   *   de: {
   *     STRING_MIN_LENGTH: "muss mindestens %d Zeichen lang sein",
   *   },
   *   default: "en",
   *   cookie: "lang",
   * }
   * */
  messages?: ValidationMessages;

  /**
   * Path to a file whose **default export** should be a map of type references.
   * These references are used to extend or complement TypeBox schemas.
   *
   * Each exported type should extend `Type.Base` (or another TypeBox type)
   * and be instantiated in the default export object.
   *
   * @example
   * import Type from "typebox";
   *
   * class TDate extends Type.Base<Date> {
   *   // ... implementation ...
   * }
   *
   * export default {
   *   Date: new TDate(),
   * };
   *
   * */
  customTypesImport?: string;

  /**
   * Name to use for custom runtime validation refinements.
   * @default "VRefine"
   * */
  refineTypeName?: string;

  settings?: TypeboxSettings;
};

export type TypeboxSettings = Partial<{
  /**
   * Determines whether types should be instantiated as immutable using `Object.freeze(...)`.
   * This helps prevent unintended schema mutation.
   * Enabling this option introduces a slight performance overhead during instantiation.
   * @default false
   * */
  immutableTypes: boolean;

  /**
   * Specifies the maximum number of errors to buffer during diagnostics collection.
   * TypeBox performs exhaustive checks to gather diagnostics for invalid values,
   * which can result in excessive buffering for large or complex types.
   * This setting limits the number of buffered errors and acts as a safeguard
   * against potential denial-of-service (DoS) attacks.
   * @default 8
   * */
  maxErrors: number;

  /**
   * Enables or disables the use of runtime code evaluation to accelerate validation.
   * By default, TypeBox checks for `unsafe-eval` support in the environment
   * before attempting to evaluate generated code.
   * If evaluation is not permitted, it falls back to dynamic checking.
   * Setting this to `false` disables evaluation entirely,
   * which may be desirable in applications that restrict runtime code evaluation,
   * regardless of Content Security Policy (CSP).
   * @default true
   * */
  useAcceleration: boolean;

  /**
   * Enables or disables 'exactOptionalPropertyTypes' check semantics. By default, TypeScript
   * allows optional properties to be assigned 'undefined'. While this behavior differs from the
   * common interpretation of 'optional' as meaning 'key may be absent', TypeBox adopts the default
   * TypeScript semantics to remain consistent with the language. This option is provided to align
   * runtime check semantics with projects that configure 'exactOptionalPropertyTypes: true' in
   * tsconfig.json.
   * @default false
   * */
  exactOptionalPropertyTypes: boolean;

  /**
   * Controls whether internal compositor properties (`~kind`, `~readonly`, `~optional`) are enumerable.
   * @default false
   * */
  enumerableKind: boolean;
}>;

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
