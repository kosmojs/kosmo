---
title: Configuration
description: >-
    Complete reference for kosmo.config.ts - the frontend, backend and validation blocks,
    cacheDir, base URLs, stack plugins and vite options, and the project-level settings in package.json.
head:
  - - meta
    - name: keywords
      content: >-
        kosmo.config.ts, defineConfig, frontend stack, backend stack, base url, devHost, previewHost,
        distDir, viteConfig, cacheDir, validation, openapi, ssr, ssg, tanstack query
---

Every source folder owns a `kosmo.config.ts`. It is the one file that decides what that folder *is* -
which frameworks it runs, where it is served from, and what gets built for it.

```txt
my-app/
├── package.json                    <- project-level settings
└── src/
    ├── front/
    │   └── kosmo.config.ts         <- this folder's config
    └── admin/
        └── kosmo.config.ts         <- independent of front's
```

There is no project-wide `kosmo.config.ts`, and no `vite.config.ts`:
each side of the folder carries its own `viteConfig`.

## The Shape

The config is declarative - you describe what the folder has:

```ts [src/app/kosmo.config.ts]
import { defineConfig } from "@kosmojs/dev";

export default defineConfig({
  frontend: {
    stack: "react", // or solid, vue, svelte, mdx
    base: "/",
    ssr: true,
    ssg: false,
    tanstack: { query: false },
    test: { seed: false },
  },
  backend: {
    stack: "hono", // or h3, koa
    base: "/api",
    test: { seed: false },
  },
  validation: true,
  typecheck: true,
  cacheDir: "cache", // optional, shared by cache-producing features
});
```

A folder can have both web sides, or just one, or neither,
and a [sidecar](/sidecar/intro) next to them or on its own.
A folder with only a `sidecar` builds a process, and KosmoJS routes nothing to it.

Every feature key follows the same pattern: a plain value turns it on with defaults.

## frontend

### frontend.stack - required

`"react"` · `"solid"` · `"vue"` · `"svelte"` · `"mdx"`

A bare name runs that stack's Vite plugin with defaults:

```ts
stack: "react"
```

To configure it, construct the plugin yourself and pass it alongside the name:

```ts
import react from "@vitejs/plugin-react";

stack: {
  name: "react",
  plugin: react({ jsxRuntime: "automatic" }),
}
```

`name` is what KosmoJS routes on - which stack runs, which page extensions it watches,
the `jsxImportSource` it writes into your tsconfig.
`plugin` is handed to Vite as you built it, alongside anything KosmoJS adds for that stack.

The default plugin each stack resolves to:

| stack | default plugin |
|---|---|
| react | `@vitejs/plugin-react` |
| solid | `@solidjs/vite-plugin` |
| vue | `@vitejs/plugin-vue` |
| svelte | `@sveltejs/vite-plugin-svelte` |
| mdx   | `@mdx-js/rollup`, with a basic set of `remarkPlugins` |

Bring your own plugin instance:

```ts
import mdx from "@mdx-js/rollup";

stack: {
  name: "mdx",
  plugin: mdx({
    remarkPlugins: [frontmatterPlugin, mdxFrontmatterPlugin],
    rehypePlugins: [rehypeSlug],
  }),
}
```

::: warning Don't also list the **stack** plugin in `viteConfig.plugins`
Whichever form you use above, the stack plugin reaches Vite through `stack`.
Listing it in `viteConfig.plugins` as well runs its transform twice.

This applies to the stack plugin alone. Every other plugin - Tailwind, SVGR, whatever else -
belongs in [viteConfig.plugins](#frontend-viteconfig) as usual.
:::

### frontend.base - required

The URL prefix this folder's pages are served from. Must be absolute:

```ts
base: "/"          // app at the root
base: "/admin"     // admin dashboard under /admin
```

Duplicate slashes are collapsed and a trailing slash is stripped,
so `"/admin/"` and `"//admin"` both resolve to `"/admin"`.
Path traversal segments (`../`, `/./`) are rejected at startup.

### frontend.ssr

[Server-side rendering](/frontend/server-side-render).
Accepts `true`, or an options object:

```ts
ssr: true

ssr: {
  renderMode: {
    "docs/**": "stream",
  },
}
```

**`renderMode`** - `"string"` (default), `"stream"`, or a glob map for per-route selection.
[Details&nbsp;›](/frontend/server-side-render#selecting-the-render-mode)

### frontend.ssg

[Static site generation](/frontend/static-site-generation).

```ts
ssg: true
```

Renders routes to static HTML at build time. Requires `ssr: true` -
the scaffolder turns SSR on for you when you ask for SSG.
Dynamic routes declare their variants with `staticParams` in the route's `index.ts`.

### frontend.tanstack

```ts
tanstack: { query: true }
```

Deploys the `_/query` runtime, swaps `_/app` for a provider that supplies the query client,
and gives each SSR request its own client. [Details&nbsp;›](/frontend/tanstack-query)

### frontend.test

Setup [frontend testing](/frontend/testing).

Enabled by default with `seed: false`: the harness is generated
and existing `index.test.ts` / `index.spec.ts` files under `pages/` are discovered and run,
without seeding a test file for every route.

Set `test: true` (or `test: { seed: true }`) to seed starter tests; set `test: false` to disable testing.

### frontend.templates

Overrides the seeded route, page and layout boilerplate by route pattern.
Each pattern maps to a directory holding `index.tpl`, `page.tpl` and `layout.tpl`, each optional:

```ts
templates: {
  "landing/*": "templates/landing",
  "marketing/**": "templates/landing",
}
```

[Custom Page Templates&nbsp;›](/frontend/custom-templates)

### frontend.viteConfig

Vite's `UserConfig` for the client build - `plugins`, `resolve`, `css`, `server`, `define`, `optimizeDeps`, and the rest:

```ts
frontend: {
  stack: "react",
  base: "/",
  viteConfig: {
    // the React plugin reaches Vite through `stack`; anything else goes here // [!code hl]
    plugins: [tailwindcss() as never],
    resolve: {
      alias: { "#shared": "/src/shared" },
    },
    css: {
      preprocessorOptions: { scss: { api: "modern" } },
    },
  },
}
```

::: tip `as never` on plugins
Vite's `PluginOption` is deeply recursive, and plugins that return an array -
Tailwind among them - nest one level further as `Plugin[][]`.
That is enough to push the comparison past TypeScript's limit:

```txt
error TS2321: Excessive stack depth comparing types
  '{ frontend: { ... viteConfig: { plugins: Plugin<any>[][]; }; }; ... }'
  and 'FolderConfig'.
```

The error is reported on `defineConfig(...)`, not on the plugin line,
because what fails is the whole config object being compared against `FolderConfig` -
the plugin is just what made the comparison too deep.
The fix still goes on the plugin entry:

```ts
plugins: [tailwindcss() as never]
```

`never` is assignable to every type, so the recursion stops there without widening anything.
Reach for it when [typecheck](/cli/typecheck) reports TS2321 on a `defineConfig` call; it is not needed otherwise.
:::

A handful of Vite keys are **not** accepted inside `viteConfig`,
because KosmoJS derives them from the source-folder layout:
`root`, `base` (the folder's prefixes come from `frontend.base` / `backend.base`),
`cacheDir` (use the top-level [cacheDir](#cachedir) instead),
`mode`, `builder`, `future`, `legacy`.

## backend

### backend.stack - required

`"hono"` · `"h3"` · `"koa"`

A bare name, or the same object form the frontend takes.
The backend stacks have no Vite plugin, so the object carries only `name` today and the bare name is the usual form.
Vite settings for the API build go in [viteConfig](#backend-viteconfig).

### backend.base - required

The URL prefix this folder's API routes are served from - a **full path**,
resolved on its own rather than against `frontend.base`:

```ts
frontend: { base: "/vue" },
backend:  { base: "/vue/api" },   // routes at /vue/api/<route name>
```

Nesting it under the frontend base is the convention the scaffolder follows,
but nothing requires it - the two prefixes are independent:

```ts
frontend: { base: "/admin" },
backend:  { base: "/api/v2" },    // routes at /api/v2/<route name>
```

A route's final URL is `backend.base` + route name:

```
base "/api"        route "users/[id]"  ->  /api/users/:id
base "/admin/api"  route "users/[id]"  ->  /admin/api/users/:id
base "/v1"         route "users/[id]"  ->  /v1/users/:id
```

The `api/` directory name never appears in the URL - it separates server routes from `pages/` on disk, nothing more.

### backend.openapi

Derives an [OpenAPI 3.1 spec](/openapi/intro) from this folder's routes. Options are required:

```ts
backend: {
  stack: "hono",
  base: "/api",
  openapi: {
    outfile: "openapi.json",
    openapi: "3.1.0",
    info: { title: "My API", version: "1.0.0" },
    servers: [{ url: "https://api.example.com/api" }],
  },
}
```

[Details&nbsp;›](/openapi/config)

### backend.alias

Maps a public URL to an existing named route:

```ts
alias: {
  "/feed.xml": "rss",             // /feed.xml handled by the "rss" route
  "/members/[id]": "users/[id]",  // param names must match exactly
}
```

The key is absolute and is *not* prefixed by the router's base.
If it carries dynamic segments, their names must match the target route's parameters exactly, or the request 404s.

[Details&nbsp;›](/backend/aliases)

### backend.test

Setup [backend testing](/backend/testing).

Enabled by default with `seed: false`: the harness is generated
and existing `index.test.ts` / `index.spec.ts` files under `api/` are discovered and run,
without seeding a test file for every route.

Set `test: true` (or `test: { seed: true }`) to seed starter tests; set `test: false` to disable testing.

### backend.templates

Overrides the seeded route and `use.ts` boilerplate by route-name pattern.
Each pattern maps to a directory holding `index.tpl` and `use.tpl`, each optional.
This is what makes it useful for seeding CRUD endpoints across many tables at once.

```ts
templates: {
  "crud/**": "templates/crud",
}
```

[Details&nbsp;›](/backend/custom-templates)

### backend.viteConfig

Vite's `UserConfig` for the API build, with the same exclusions as the frontend's:

```ts
backend: {
  stack: "hono",
  base: "/api",
  viteConfig: {
    define: { __API_BUILD__: true },
  },
}
```

The two sides are built separately, so `frontend.viteConfig` and `backend.viteConfig` are independent.

That goes for env files too: `envDir` and `envPrefix` set in one side's `viteConfig`
decide which [env files](/essentials/env-files) that side reads.

## sidecar

Adds a **sidecar** to this folder: a process to build, and nothing KosmoJS routes to -
a queue consumer, a mail sender, a listener speaking another protocol.
It sits next to `frontend` and `backend`, or alone.

```ts [kosmo.config.ts]
defineConfig({
  // ...
  sidecar: {
    serve: true,
  },
});
```

| Option | |
|---|---|
| `serve` | import and run it under `kosmo serve` - development only |
| `test` | load its [tests](/sidecar/testing) into Vitest - off by default |
| `viteConfig` | Vite's `UserConfig` for this build, same exclusions as above |

`serve` is required, the rest are optional.
[Details&nbsp;›](/sidecar/config#options)

The block names no files. By convention, a sidecar is `sidecar/entry.ts` and `sidecar/run.ts`,
seeded when missing, the way a backend is `api/app.ts` and the rest.
The entry says what the service is; the runner says how it is supervised -
which is why the dev server needs only the entry, and replaces the runner with itself.
[Details&nbsp;›](/sidecar/config#the-files)

One sidecar per folder; a second process is a second folder.

The build writes into `dist/<folder>/sidecar/`, clear of the `api/`, `client/` and `ssr/` trees a web build owns.

A sidecar is built the way the backend side is - a Node bundle, no client assets -
so `viteConfig` here carries the same shape and the same exclusions as [backend.viteConfig](#backend-viteconfig):

```ts [kosmo.config.ts]
defineConfig({
  // ...
  sidecar: {
    serve: false,
    viteConfig: {
      define: { __WORKER_BUILD__: true },
    },
  },
});
```

## typecheck

Whether [kosmo typecheck](/cli/typecheck) covers this folder. On by default:

```ts
defineConfig({
  // ...
  typecheck: true,
});
```

Set it to `false` for a folder you do not want checked - a sidecar wrapping third-party JavaScript,
a folder mid-migration, anything where a red `tsc` is noise rather than signal.
It covers the whole folder: a sidecar is checked, or not, along with the pages and API beside it.

The folder still builds and still runs; it is only left out of typecheck runs.

## cacheDir

Optional cache directory, shared by cache-producing features.
Relative to the config file. There is no cache by default.

```ts
defineConfig({
  // ...
  cacheDir: "cache",
});
```

The layout is `<cacheDir>/<api|pages>/<route>/typemap.json`.

```txt
cache/
├── api/
│   └── users/[id]/typemap.json
└── pages/
    └── dashboard/[view]/typemap.json
```

Commit `cacheDir`: entries use relative paths and content hashes,
so the cache persists across clones, CI runs and platforms.

## validation

Runtime validators derived from [your&nbsp;types](/validation/intro).
It validates incoming requests on the [backend](/backend/validation/intro) and
page params/query on the [frontend](/frontend/validation/intro).

Validation is enabled by default for any folder with a frontend or backend -
page validation and API validation are wired automatically.
Set `validation: false` to disable it.

```ts
validation: true
```

For anything beyond on/off, pass an options object instead:

```ts
validation: {
  // localized validation messages, keyed by language
  messages: {
    en: {
      STRING_MIN_LENGTH: "must be at least %d character%s long",
      NUMBER_MULTIPLE_OF: "must be a multiple of %s",
    },
    de: {
      STRING_MIN_LENGTH: "muss mindestens %d Zeichen lang sein",
    },
    default: "en",
    cookie: "lang",
  },

  // file whose default export maps custom TypeBox types
  customTypesImport: "#/validation/types.ts",

  // identifier used for runtime refinements, default "VRefine"
  refineTypeName: "Refine",

  settings: {
    maxErrors: 8,                     // cap buffered diagnostics (DoS guard)
    useAcceleration: true,            // disable where unsafe-eval is blocked by CSP
    exactOptionalPropertyTypes: false,
    immutableTypes: false,
  },
}
```

- **`messages`** is the place for localized validation messages and project wording -
it changes every built-in validation message per source folder, backend and frontend alike.
- **`refineTypeName`** renames `VRefine` if it collides with something in your codebase.
The name is global and import-free either way. [Details&nbsp;›](/validation/refine)
- **`settings.useAcceleration: false`** disables runtime code evaluation and falls back to dynamic checking;
useful when a strict Content-Security-Policy forbids `unsafe-eval`.
- **`settings.exactOptionalPropertyTypes: true`** aligns runtime check semantics with the TypeScript flag of the same name.

### Validation messages

`validation.messages` accepts:

```ts
Record<LangsUnion, MessagesObject> & {
  default?: LangsUnion; // default: "en"
  cookie?: string;      // default: "lang"
}
```

It is optional. When omitted, it defaults to:

```ts
{
  en: {}, // empty MessagesObject: every default English key
  default: "en",
  cookie: "lang",
}
```

`LangsUnion` is the set of language codes KosmoJS ships language packs for.
A `MessagesObject` maps validation message keys to wording overrides:
an empty object (`{}`) uses all default keys for that language, and keys you provide replace only those defaults.
Values use the same format placeholders as the defaults (for example `%d` and `%s`).

KosmoJS provides a set of language packs. If your language is not in the list,
open an issue or a pull request providing the pack.
[Supported languages and usage&nbsp;›](/validation/localization)

The `cookie` option names the cookie read for the user's selected language on **both the backend and the frontend**.
Resolution is:

1. the language in that cookie, when present and supported;
2. otherwise `default`, when set;
3. otherwise `en`.

KosmoJS provides no i18n UX or language switcher - reading the cookie is the integration,
while writing it is your application's job.

KosmoJS does not provide general i18n functionality. Only validation messages are localized.
Other errors remain in English; they are intended for development and should not be surfaced on user-facing pages.

## What the scaffolder writes

Rather than assembling this by hand, let [kosmo folder](/cli/folder) write the right config for your answers - interactively, or from flags.
It names the bases after the folder: `/<folder>` for the frontend, `/<folder>/api` for the backend.

For reference, these are the configs it produces for a folder named `front`:

:::tabs variant:code
== React + Hono
```ts
// React + Hono
import { defineConfig } from "@kosmojs/dev";

export default defineConfig({
  frontend: {
    stack: "react",
    base: "/front",
    ssr: true,
    ssg: false,
    tanstack: { query: false },
    test: { seed: false },
  },
  backend: {
    stack: "hono",
    base: "/front/api",
    test: { seed: false },
  },
  validation: true,
  typecheck: true,
});
```

== Frontend only
```ts
// Frontend only
import { defineConfig } from "@kosmojs/dev";

export default defineConfig({
  frontend: {
    stack: "react",
    base: "/front",
    ssr: true,
    ssg: false,
    tanstack: { query: false },
    test: { seed: false },
  },
  validation: true,
  typecheck: true,
});
```

== Backend only
```ts
// Backend only
import { defineConfig } from "@kosmojs/dev";

export default defineConfig({
  backend: {
    stack: "koa",
    base: "/front/api",
    test: { seed: false },
  },
  validation: true,
  typecheck: true,
});
```

== MDX docs
```ts
// MDX docs
import { defineConfig } from "@kosmojs/dev";

export default defineConfig({
  frontend: {
    stack: "mdx",
    base: "/docs",
    ssr: true,
    ssg: false,
    test: { seed: false },
  },
  validation: true,
  typecheck: true,
});
```
:::

> Changing what a folder has - adding `ssr`, a `backend`, `validation` - requires a **dev server restart**.
The config is read once per process; saving `kosmo.config.ts` restarts the dev server automatically.
A new source folder, or a file imported by the config, still needs a manual restart.

## Project Settings - package.json

A few settings are project-wide rather than per-folder, and live in the root `package.json`:

- `devHost` - the host:port the dev server is listening on; default: `127.0.0.1:4556`
- `previewHost` - the host:port the preview server is listening on; default: `127.0.0.1:4558`
- `distDir` - build output directory for every folder; default: `dist`

All goes under `kosmo` key and are optional; if any omitted, default values are used:

```json [package.json]
{
  "type": "module",
  "kosmo": { // [!code hl:5]
    "devHost": "127.0.0.1:4556",
    "previewHost": "127.0.0.1:4558",
    "distDir": "dist"
  },
  "scripts": {
    "dev": "kosmo serve",
    "build": "kosmo build",
    "preview": "kosmo preview",
    "typecheck": "kosmo typecheck",
    "folder": "kosmo folder"
  }
}
```

`previewHost` is separate from `devHost` so preview and the dev server can run in parallel.

> Changing `distDir` also means updating `.gitignore`, which the scaffolder points at the default `/dist/`.

## TypeScript Config

### Root tsconfig.json

The project root has a `tsconfig.json` covering anything you keep outside `src/`:

```json [tsconfig.json]
{
  "extends": "./var/lib/tsconfig.json",
  "exclude": ["./dist/", "./src/", "./var/", "./public/"]
}
```

With no `include`, TypeScript takes every file under the root, minus that list,
and minus `node_modules`, which it always leaves out.

That covers code nothing imports - a migration script, a worker,
a standalone config, a helper you only ever run by hand - without listing anything.
Those have no importer to pull them in, so a [root run](/cli/typecheck) is what checks them.

Each excluded directory has its reason:

- `src/` - every source folder is checked on its own, against its own path mappings
- `var/` - derived code, already checked by the folder it belongs to
- `dist/` - build output, wherever [distDir](#project-settings-package-json) points
- `public/` - static assets, served as they are

Add your own entries to `exclude` as needed, but keep these four.

---

::: warning Keep `var/` excluded
The derived code in `var/lib/` is generated against each folder's own path mappings.
In the root program `_/` resolves against the wrong folder, so you get errors in files you cannot fix -
they are rewritten on the next run.
:::

> A project created before v0.7.0 has `"include": ["./var/lib/*.d.ts"]` in place of the `exclude`,
and checks only the paths added to that list.
Replace it with the `exclude` above to have the root cover everything outside those four.

### Per-folder tsconfig.json

Each source folder has its own `tsconfig.json` extending a derived base in var/lib dir:

```json [src/front/tsconfig.json]
{
  "extends": "../../var/lib/front/tsconfig.json",
  "exclude": ["./public/"]
}
```

`public/` holds static assets, served as they are, so it stays out of the check.

The base `tsconfig.json` supplies the framework's `jsxImportSource`, the reserved path mappings,
and strict compiler settings. Anything you add in your own `compilerOptions` wins, and applies to that folder only:

```json [src/front/tsconfig.json]
{
  "extends": "../../var/lib/front/tsconfig.json",
  "exclude": ["./public/"],
  "compilerOptions": {
    "exactOptionalPropertyTypes": false
  }
}
```

Note there is no `include` in a source folder's `tsconfig.json`.
The base `tsconfig.json` already has everything a source folder normally needs.

But if you really need to include more, carry these base entries over first:

```json
["./", "../../var/lib/<folder>/", "../../var/lib/*.d.ts"]
```

So your file should look like this:

```json [src/front/tsconfig.json]
{
  "extends": "../../var/lib/front/tsconfig.json",
  "include": ["./", "../../var/lib/front/", "../../var/lib/*.d.ts", "../../shared"]
}
```

::: tip You do not need `include` to *use* shared code
Anything you import is typechecked along with the file importing it.
`import { formatUser } from "#/shared/user"` pulls `shared/user.ts` into that
folder's program whatever `include` says - the `#/` prefix resolves it,
and there is nothing to add to any `tsconfig.json`.
:::
