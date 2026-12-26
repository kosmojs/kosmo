---
title: Features
description: >-
    Explore KosmoJS features including multiple source folders,
    directory-based routing, end-to-end type safety, derived fetch clients,
    OpenAPI specs, and framework freedom - Hono, H3, Koa, React, Solid, Svelte, Vue, MDX.
head:
  - - meta
    - name: keywords
      content: >-
        typescript validation, vite multi-app, type-safe routing,
        unified page routes, route loaders, error files, validation localization,
        unified navigation, useNavigate, typed links, svelte navigation api,
        vitest, testing harness, isomorphic fetch clients, ssr, streaming ssr, openapi 3.1,
        tanstack query, react query, solidjs, react, vue, mdx, hono, h3, koa
---

Everything KosmoJS provides, at a glance.

## Multiple Source Folders

Organize distinct concerns - public site, customer app, admin dashboard -
as independent source folders within a single `Vite` project.
Each gets its own set of frameworks, base URL, development workflow and build pipeline.

[Details&nbsp;›](/tutorial#add-more-source-folders)

## Directory-Based Routing

Your folder structure defines your routes - for both API and client pages.

```
api/users/[id]/index.ts    -> /api/users/:id
pages/users/[id]/index.ts  -> /users/:id
```

Dynamic parameters: `[id]` required · `{id}` optional · `{...path}` splat.
No separate routing config to maintain - restructure files and routes update automatically.

Mixed segments are also supported for backend routes (and some frontend integrations):

```
products/[category].html/index.ts   -> products/electronics.html
files/[name].[ext]/index.ts         -> files/document.pdf, /files/logo.png
```

[Details&nbsp;›](/routing/intro)

## End-to-End Type Safety

Write `TypeScript` types once - KosmoJS derives runtime validators automatically.
The same definition drives compile-time checking, runtime validation, type-safe fetch clients, and OpenAPI specs.

```ts
export default defineRoute<"users">(({ POST }) => [
  POST<{
    json: {
      email: VRefine<string, { format: "email" }>;
      age: VRefine<number, { minimum: 18 }>;
    },
    response: [200, "json", User],
  }>(async (ctx) => {
    const { email, age } = ctx.validated.json;
    // payload validated before reaching here
    // response validated before sending
  }),
]);
```

The same high-performance schemas drive validation on the server, the client, and fetch requests:

- **Backend request validation** - `params`, `query`, `headers`, `cookies`, and `json` / `form` / `raw` bodies, plus declared responses.
- **Frontend page validation** - route params and query are checked and coerced before the loader runs.
- **Client-side fetch validation** - outgoing payloads are validated before a request is sent.
- **Structured failures** - invalid data throws a `ValidationError` with `target`, field-level `errors`, `errorMessage` and `errorSummary`.
- **Refinements and coercion** - `VRefine` adds JSON Schema constraints inline in types; params and query coerce numbers/booleans by target rules.

[Frontend&nbsp;validation&nbsp;›](/frontend/validation/intro) · [Backend&nbsp;validation&nbsp;›](/backend/validation/intro)

## Unified Route Definitions

Backend and frontend routes follow the same pattern:
`api/**/index.ts` and `pages/**/index.ts` declare routes with `defineRoute`
across Hono, H3, Koa, React, SolidJS, Vue, Svelte and MDX.
On page routes, the sibling `page.*` renders UI and `layout.*` wraps it;
params, query, loaders, redirects and `staticParams` live in `index.ts` -
switching frontends changes component syntax, not route conventions.

```ts [pages/users/[id]/index.ts]
import { defineRoute } from "_/pages";

export default defineRoute<"users/[id]", [number], {
  tab?: "profile" | "posts";
}>();
```

[Frontend&nbsp;routing&nbsp;›](/frontend/routing) ·
[Frontend&nbsp;validation&nbsp;›](/frontend/validation/intro)

### Unified Loaders

Loaders are part of the same `defineRoute` call in `index.ts` on every frontend.
`load` can name a compatible GET API route or be a function with an explicit return type:

```ts [pages/users/[id]/index.ts]
import { defineRoute } from "_/pages";

export default defineRoute<"users/[id]", [number]>({
  load: "users/[id]",
});
```

[Data&nbsp;loaders&nbsp;›](/frontend/data-loaders)

### Error Files

An `error.*` file beside a page handles data-layer failures for that route and its descendants.
The root `pages/error.*` is the default error file: it covers routes without a nearer one
and renders unmatched URLs as a 404 (`kind: "http"`, `error.status === 404`).

During SSR, an operational error rendered by an error file answers with the error's status;
unhandled failures answer `500`.

[Error&nbsp;files&nbsp;›](/frontend/validation/errors) ·
[SSR&nbsp;error&nbsp;handling&nbsp;›](/frontend/server-side-render#error-handling)

## Localized Validation Messages

Built-in validation messages are localized per source folder with `validation.messages`.
Configure the languages your app uses, override any wording,
and let one language cookie select the locale on backend and frontend.

```ts [src/app/kosmo.config.ts]
validation: {
  messages: {
    en: {}, // use every default English message
    de: {
      STRING_MIN_LENGTH: "muss mindestens %d Zeichen lang sein",
    },
    default: "en", // fallback language
    cookie: "lang", // cookie read on backend and frontend
  },
}
```

[Validation&nbsp;localization&nbsp;›](/validation/localization)

## Typed Fetch Clients + OpenAPI

For every API route, KosmoJS produces a fully-typed fetch client
and an OpenAPI 3.1 spec - both derived from the same type definitions.

```ts
import fetchClients from "_/fetch";

const user = await fetchClients["users/[id]"].GET([123]);
// fully typed, validates payload client-side before the request is sent
```

[Fetch&nbsp;Clients&nbsp;›](/fetch/intro) · [OpenAPI&nbsp;›](/openapi/intro)

## Isomorphic Fetch

The same fetch client runs on the server and the client.

When a call fires during SSR, the request goes to the API route in-process,
skipping the network while still running the full validation and handler chain.

The result is serialized into the page and reused on hydration,
so the request is not repeated on the client.

```ts
// runs on the server during SSR, on the client during navigation -
// same route loader, same types, no network hop on the server
export default defineRoute<"users/[id]", [number]>({
  load: "users/[id]",
});
```

[Details&nbsp;›](/fetch/isomorphic-clients)

## Built-in Streaming SSR

Render pages as a stream instead of a single string - the shell flushes to the browser early,
improving Time-to-First-Byte for large pages or long data-fetching chains.

Each framework streams through its own native renderer,
returning a web-standard `ReadableStream` that works the same on Node, Bun, and Deno;

Streaming is opt-in - every route defaults to string rendering.
Set `renderMode: "stream"` to stream all routes, or map glob patterns for per-route selection:

```ts [kosmo.config.ts]
frontend: {
  ssr: {
    renderMode: {
      "docs/**": "stream",
    },
  },
}
```

Available for `React`, `SolidJS`, and `Vue`; `Svelte` and `MDX` render to a string.

[Details&nbsp;›](/frontend/server-side-render#stream-rendering)

## Composable Middleware (Slots)

Global middleware defined in `api/use.ts` can be overridden per-route or per-subtree
using named slots - without removing or bypassing parent middleware entirely.

```ts
// global default in api/use.ts
use(async (ctx, next) => { /* ... */ }, { slot: "logger" })

// override for a specific route
use(async (ctx, next) => { /* custom logger */ }, { slot: "logger" })
```

Slots give you surgical control over middleware composition:
replace only what needs replacing, inherit everything else.
Custom slot names are supported by extending the `UseSlots` interface.

[Details&nbsp;›](/backend/middleware#slot-composition)

## Cascading Middleware

Place a `use.ts` file in any folder and its middleware automatically wraps all routes in that folder
and its subfolders - no imports or wiring needed.

```
api/admin/use.ts       -> wraps all routes under /api/admin
api/admin/users/use.ts -> wraps only routes under /api/admin/users
```

Parent middleware always runs before child middleware.
Combine with slots to override globals for entire route subtrees.

[Details&nbsp;›](/backend/cascading-middleware)

## Unified Navigation

Every frontend engine provides the same typed route tuple for navigation:
`Link` in markup and `useNavigate()` from `_/use` in code.

```tsx
import Link from "@/components/Link";
import { useNavigate } from "_/use";

export default function Menu() {
  const navigate = useNavigate();

  return (
    <>
      <Link to={["users/[id]", 123]}>Profile</Link>
      <button
        onClick={() =>
          navigate(["users/[id]", 123], { query: { tab: "posts" } })
        }
      >
        Open profile
      </button>
    </>
  );
}
```

Route names and params are checked at compile time by every engine.

[Details&nbsp;›](/frontend/navigation)

## Nested Layouts

Frontend pages support nested layout components that wrap child routes -
compose shared UI (nav, sidebars, auth shells) at any level of the route hierarchy.

```
pages/
  app/
    layout.tsx        <- wraps all /app/* pages
    dashboard/
      layout.tsx      <- wraps all /app/dashboard/* pages
      index.ts
      page.tsx
      settings/
        index.ts
        page.tsx
```

[Details&nbsp;›](/frontend/routing)

## Vitest Integration

Source folders get Vitest harnesses automatically.
Backend tests run through the real route stack in-process - no network, no server, no mocks.
Frontend tests run against a real disposable server and can drive a browser or assert SSR HTML.

```ts
import { prepareHarness } from "_/test/api";

const { client, clients } = await prepareHarness("users/[id]");
const { body, response } = await client.GET([1]);
// regular client; returns { body, response } on success, throws on errors
```

```ts
import { prepareHarness } from "_/test/pages";

const { page, pages } = await prepareHarness("account");
const html = await fetch(page.href()).then((r) => r.text());
```

[Backend&nbsp;testing&nbsp;›](/backend/testing) ·
[Frontend&nbsp;testing&nbsp;›](/frontend/testing)

## TanStack Query Integration

Opt into TanStack Query per source folder and KosmoJS wires it for you -
the query client is provided, per-request on the server
and a singleton in the browser, with no setup in your app code.

Enabling it is one option; using it is just importing `useQuery`.

```ts [kosmo.config.ts]
frontend: { stack: "react", base: "/", tanstack: { query: true } }
```

```tsx
// then, in any component - the client is already provided
const { data } = useQuery({ queryKey: ["users", id], queryFn: () => GET([id]) });
```

Works across `React`, `SolidJS`, `Vue`, and `Svelte`, each on its own official adapter.
KosmoJS provides the seamless basic path and stays out of the way of the rest:
advanced SSR warmup uses TanStack's own `dehydrate` and `HydrationBoundary` directly,
not a wrapper that could drift from them.

[Details&nbsp;›](/frontend/tanstack-query)

## Sidecars

Some work has no request behind it.
A **sidecar** is a standalone process built from a source folder -
a queue consumer, a mail sender, a cron runner, a listener speaking another protocol.
It is a block of the folder, like `frontend` and `backend`, with its files in `sidecar/`:

```
src/
  front/        React + Hono, base "/", and a sidecar in front/sidecar/
  mailer/       a sidecar alone - sidecar/entry.ts + sidecar/run.ts
```

It is still a source folder, so `@/` and `#/` work as usual,
`pnpm build mailer` builds just it, and `pnpm typecheck mailer` checks it.
With `serve` on, `kosmo serve` runs it beside your app and reloads it on change.

Folders build together and run apart: the HTTP dispatcher never starts a sidecar,
so a background job cannot take your routes down with it.

[Details&nbsp;›](/sidecar/intro)

## Multiple Frameworks

- **Backend:** `Hono`, `H3`, `Koa` - same routing architecture, middleware, validation and type safety.
- **Frontend:** `React`, `Vue`, `SolidJS`, `Svelte`, `MDX` - same routing/layout/SSR.

Different source folders can use different framework combinations.
When you add a source folder, KosmoJS seeds a ready-to-go setup for your chosen stack -
router config, entry points, TypeScript settings, and all the wiring between them.
Switch frameworks per folder without learning a new set of conventions.

[Details&nbsp;›](/frontend/intro)

## Built on Proven Tools

No proprietary runtime, no custom bundler, no framework lock-in.
Every layer is a tool you can use, debug, and replace independently.

---

<div class="text-center">
  <LinkButton href="/start">Get Started</LinkButton>
</div>
