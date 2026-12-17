---
title: Server-Side Rendering
description: >-
    Add SSR capabilities to React, SolidJS, Vue, Svelte and MDX applications using KosmoJS SSR setup.
    String and stream rendering patterns, production builds, and deployment configurations for server-rendered applications.
head:
  - - meta
    - name: keywords
      content: >-
        react ssr, solidjs ssr, vue ssr, svelte ssr, mdx ssr, server rendering, hydration,
        renderToString, renderToStream, ssr error handling, csr fallback, react ssr, vue ssr,
        production rendering, stream rendering, ssr redirects, kosmojs ssr
---

SSR adds production-ready server rendering while keeping your dev workflow unchanged.

Every folder comes with `ssr: true`.
Flip it in the folder's `kosmo.config.ts` to turn it off:

```ts [kosmo.config.ts]
import { defineConfig } from "@kosmojs/dev";

export default defineConfig({
  frontend: {
    stack: "react",
    base: "/",
    ssr: true, // or false to disable [!code hl]
  },
});
```

:::details SSR runs in production builds only

`pnpm dev` is **always** Vite + HMR + client-side rendering, whether or not SSR enabled.

To see, test or debug anything server-rendered, use [kosmo preview](/dev-build-run/production-preview) -
it serves the production build and rebuilds on change:

```sh
pnpm preview
```

This trips up people arriving from Next/Nuxt/TanStack Start, where dev mirrors prod rendering.
See [Debugging SSR](#preview) for the working loop.
:::

## Server Entry Point

`entry/server.ts` is seeded with a default implementation.
`renderFactory` accepts a callback returning an object with two required methods:

- `renderToString(url, SSROptions)` - renders the complete page, then returns it
  as a string.
- `renderToStream(url, SSROptions)` - renders the page as a `ReadableStream` for
  progressive flushing.

Both methods return the same `{ head, html }` shape - the only difference is that
`renderToString` resolves `html` to a string, while `renderToStream` resolves it
to a `ReadableStream`. Both renderers are imported from `_/entry/server`, and each
method returns rendered content the server assembles into the full response.

Which method runs for a given route is controlled by [renderMode](#selecting-the-render-mode) -
both are implemented, and the mode decides which one the server calls per route.

:::tabs key:frontend variant:code
== React
```ts
// React: entry/server.ts
import renderFactory, {
  createRoutes,
  renderToStream,
  renderToString,
} from "_/entry/server";

import routerFactory from "../router";

const routes = createRoutes();
const { serverRouter } = routerFactory(routes);

export default renderFactory(() => {
  return {
    renderToString(url, { assets }) {
      return renderToString(
        () => serverRouter(url),
        { headerTags: assets.map(({ tag }) => tag) },
      );
    },
    renderToStream(url, { assets }) {
      return renderToStream(
        () => serverRouter(url),
        { headerTags: assets.map(({ tag }) => tag) },
      );
    },
    onError(error) {
      // reports only - it cannot change the response; never throw from it
      reportToMonitoring(error, { url: error.url });
    },
  };
});
```

== Solid
```ts
// Solid: entry/server.ts
import renderFactory, {
  createRoutes,
  renderToStream,
  renderToString,
} from "_/entry/server";

import routerFactory from "../router";

const routes = createRoutes();
const { serverRouter } = routerFactory(routes);

export default renderFactory(() => {
  return {
    renderToString(url, { assets }) {
      return renderToString(
        () => serverRouter(url),
        { headerTags: assets.map(({ tag }) => tag) },
      );
    },
    renderToStream(url, { assets }) {
      return renderToStream(
        () => serverRouter(url),
        { headerTags: assets.map(({ tag }) => tag) },
      );
    },
    onError(error) {
      // reports only - it cannot change the response; never throw from it
      reportToMonitoring(error, { url: error.url });
    },
  };
});
```

== Vue
```ts
// Vue: entry/server.ts
import renderFactory, {
  createRoutes,
  renderToStream,
  renderToString,
} from "_/entry/server";

import routerFactory from "../router";

const routes = createRoutes();
const { serverRouter } = routerFactory(routes);

export default renderFactory(() => {
  return {
    renderToString(url, { assets }) {
      return renderToString(
        () => serverRouter(url),
        { headerTags: assets.map(({ tag }) => tag) },
      );
    },
    renderToStream(url, { assets }) {
      return renderToStream(
        () => serverRouter(url),
        { headerTags: assets.map(({ tag }) => tag) },
      );
    },
    onError(error) {
      // reports only - it cannot change the response; never throw from it
      reportToMonitoring(error, { url: error.url });
    },
  };
});
```

== Svelte
```ts
// Svelte: entry/server.ts
import renderFactory, {
  createRoutes,
  renderToString,
  // no renderToStream on Svelte folders
} from "_/entry/server";

import routerFactory from "../router";

const routes = createRoutes();
const { serverRouter } = routerFactory(routes);

export default renderFactory(() => {
  return {
    renderToString(url, { assets }) {
      return renderToString(
        () => serverRouter(url),
        { headerTags: assets.map(({ tag }) => tag) },
      );
    },
    onError(error) {
      // reports only - it cannot change the response; never throw from it
      reportToMonitoring(error, { url: error.url });
    },
  };
});
```

== MDX
```ts
// MDX: entry/server.ts
import renderFactory, {
  createRoutes,
  renderToString,
  // no renderToStream on MDX folders
} from "_/entry/server";

import routerFactory from "../router";

const routes = createRoutes();
const { serverRouter } = routerFactory(routes);

export default renderFactory(() => {
  return {
    renderToString(url, { assets }) {
      return renderToString(
        () => serverRouter(url),
        { headerTags: assets.map(({ tag }) => tag) },
      );
    },
    onError(error) {
      // reports only - it cannot change the response; never throw from it
      reportToMonitoring(error, { url: error.url });
    },
  };
});
```
:::

The two methods are near-identical - `renderToString` and `renderToStream` share
imports, `head` construction, and the `{ head, html }` return. The only
difference is which renderer produces `html`:

- `renderToString` resolves `html` to a string.
- `renderToStream` resolves `html` to a `ReadableStream`.

Both are awaited. The server writes the opening HTML with `head` injected,
emits `html`, then writes the closing HTML - you return content,
and template assembly and the response are handled for you.

MDX and Svelte are the exceptions to implementing both methods: they provide only
`renderToString` and their folders do not expose the streaming render mode -
MDX because it renders static content, Svelte because its folder ships string rendering only.

## Render Factory Arguments

Both methods receive the same first two arguments - the URL and options.
Options is an object with following properties:

| Property | Description |
|----------|-------------|
| `template` | Client `index.html` from the Vite build, with <code style="white-space: nowrap">\<!--app-html--></code> placeholder for SSR injection |
| `manifest` | Vite's `manifest.json` - the full dependency graph for client modules |
| `assets` | SSR-related assets, must be injected manually |

Each `assets` entry offers several ways to consume the same asset:

```ts
{
  kind: "js" | "css";
  tag: string;      // ready-to-use script / link, for direct injection
  content: string;  // raw contents, for inlining as <style> or inline <script>
  size: number;     // for Content-Length or preload hints
  path?: string;    // asset URL, for building a tag with your own attributes.
                    // Absent for content-only assets, which have no standalone URL
}
```

The seeded entry passes `tag` straight through, which is the right default.
Reach for the other fields when an asset should be treated differently -
inlining CSS to avoid a blocking request, say, while leaving scripts as tags:

```ts
renderToString(
  () => serverRouter(url),
  {
    headerTags: assets.map(({ kind, tag, content }) =>
      kind === "css" ? `<style>${content}</style>` : tag,
    ),
  },
);
```

Most renderers only need `assets` to build `head`. `template` and `manifest` are
available for advanced cases. The stream passed to `renderToStream` is a Hono
`StreamingApi` instance - an escape hatch for custom flushing; default renderers
resolve `html` to a `ReadableStream` and leave the writing to the server.

`renderToStream` receives a third argument, the stream, for custom flushing control.

Those are the arguments the server passes *in*. The renderers you call from inside each method take their own options -
`headerTags`, and the [onError hook](#onerror-hook) for reporting a render that failed.

## Stream Rendering

Streaming renders the page as a `ReadableStream` instead of a single string,
letting the server flush the shell early and improving Time-to-First-Byte (TTFB)
for large pages or long data-fetching chains.

No extra code is needed beyond the `renderToStream` method already shown in the
[Server Entry Point](#server-entry-point) examples - it mirrors `renderToString`,
differing only in the renderer it calls and the `ReadableStream` it resolves to.

`renderToStream` from `_/entry/server` returns a web-standard `ReadableStream` for every framework,
so streaming works the same on Node, Bun, and Deno.

Streaming a route is opt-in per route via [renderMode](#selecting-the-render-mode).
MDX and Svelte are the exceptions: they provide no `renderToStream`, and their folders do not expose the streaming mode.

## Selecting the Render Mode

Every route defaults to string rendering.

To stream instead, pass `renderMode` in the `ssr` options and match routes by glob pattern:

```ts [kosmo.config.ts]
frontend: {
  ssr: {
    renderMode: {
      "docs/**": "stream",
    },
  },
}
```

- `renderMode: "string"` (default) - render every route to a string.
- `renderMode: "stream"` - stream every route.
- `renderMode: { ... }` - per-route selection by glob pattern.

`docs/*` matches only routes directly under `docs`; `docs/**` matches routes at any depth. Unmatched routes fall back to `"string"`.

To invert the default - stream everything, then opt specific routes back into strings - order patterns from specific to general:

```ts [kosmo.config.ts]
frontend: {
  ssr: {
    renderMode: {
      "users/**": "string",
      "**": "stream",
    },
  },
}
```

When a route matches multiple patterns, the first match wins - so more specific
patterns come first. Streaming a route requires the folder's renderer to
implement `renderToStream`; MDX and Svelte folders do not accept the streaming mode.

## Redirects

A redirect made while a page renders on the server goes out as a real redirect:
a 3xx status and a `Location` header, with no HTML.
A crawler or `curl` sees the redirect, not a page that navigates away once it loads.

Each framework redirects its own way:

:::tabs key:frontend variant:code
== React
```ts
// React: pages/old/index.ts
import { defineRoute } from "_/pages";
import { redirect } from "react-router";

// React Router's own redirect, thrown from the route loader
export default defineRoute<"old", [], {}, never>({
  loader() {
    throw redirect("/new", 301);
  },
});
```

```tsx
// React: pages/old/page.tsx
export default function Page() {
  return null;
}
```

React router takes a path it resolves against the folder's `base`.
A thrown `Response` carries its `Location` as is, so it includes the base -
`/app/new` in a folder whose base is `/app`.

== Solid
```ts
// Solid: pages/old/index.ts
import { defineRoute } from "_/pages";

export default defineRoute<"old">();
```

```tsx
// Solid: pages/old/page.tsx
import { Navigate } from "@solidjs/router";

export default function Page() {
  return <Navigate href="/new" />;
}
```

`<Navigate>`, `navigate()` and a query returning `redirect()` all do redirect on the server.
A&nbsp;loader redirect via `redirect()` / `navigate()` also works with Solid router.

== Vue
```ts
// Vue: pages/old/index.ts
import { defineRoute } from "_/pages";

// a Response thrown from the route loader - its Location goes out as given
export default defineRoute<"old", [], {}, never>({
  loader() {
    throw new Response(null, {
      status: 301,
      headers: { Location: "/app/new" },
    });
  },
});
```

```vue
<!-- Vue: pages/old/page.vue -->
<template><div /></template>
```

Vue also redirects from a navigation guard that returns a location, `beforeRouteEnter` say.

== Svelte
```ts
// Svelte: pages/old/index.ts
import { defineRoute } from "_/pages";

// a Response thrown from the route loader - its Location goes out as given
export default defineRoute<"old", [], {}, never>({
  loader() {
    throw new Response(null, {
      status: 301,
      headers: { Location: "/app/new" },
    });
  },
});
```

```svelte
<!-- Svelte: pages/old/page.svelte -->
<div />
```
:::

- **The status** is one of `301`, `302`, `303`, `307` or `308`.
Solid Router answers every server redirect with a `302`:
`<Navigate>` takes no status, and a `query` redirect drops the one given.
A Vue guard returns a location with no status, so it is a `302` as well.
- **A thrown `Response` with no `Location`, or with another status,** is not a redirect.
The server answers it with `500: Malformed redirect`.

The not-found page can redirect too, and the redirect goes out in place of the 404.

Streamed routes redirect the same way: every way above happens while the route resolves,
before the shell goes out.
Past the shell, the status is already sent, and a redirect can no longer become a 3xx.

In `pnpm dev`, and in a folder with SSR off, the same code redirects in the browser:
the router navigates, and no 3xx is involved.

## Fetch Errors and Recovery

Pages fetch data during server rendering through the same fetch client the browser uses,
dispatched in-process into the API app.
When a fetch fails mid-render, what happens next depends on the render mode.

### The CSR fallback - a failed server render recovers automatically.

A string-rendered page is produced in full before a single byte leaves the server,
so a failed fetch aborts the render while the response is still untouched -
the server falls back to serving the client `index.html` verbatim.

::: tip An [error&nbsp;file](/frontend/validation/errors) consumes the failure first.
When the route, a layout, or an ancestor has one, the framework renders it
and the server keeps that HTML instead of falling back.
The CSR recovery described here applies only when the failure reached no [error&nbsp;file](/frontend/validation/errors).
:::

The browser receives a clean CSR page: the client entry mounts from scratch,
fetching is retried in the browser, and any remaining failure surfaces through the error handling
the page already implements for client-side navigation.
No configuration is needed - string routes degrade to CSR on their own.
Streamed routes do too, until [their shell](#streaming-routes-recover-up-to-the-shell) goes out.

The same catch covers a **hard render failure**, not just a failed fetch:
if the component tree throws while rendering,
the partial output is discarded and the client shell is served in its place.

Server-side error boundaries behave differently in every framework,
so the fallback deliberately hands the failure to the client,
where one set of boundaries handles it the way it always does.

### What it looks like in production

The server logs the failure and the fallback that followed:

```txt
WARN: SSR failed, fallback to CSR
SSRFetchError: /api/users/123: 500 [ Internal Server Error ]
```

Nothing else announces it. The visitor still gets a working page, the status code is unchanged,
and nothing in the browser says the page was meant to be server-rendered.

So a route can quietly stop being server-rendered and stay that way until someone reads that line
or notices the missing markup in view-source.

Which is exactly why the renderers take an [onError](#onerror-hook) hook:
it turns that line into an event your monitoring can see.

Two practical habits follow:

- **When a page loses its SSR, look at the server side first.**
An empty shell in production is usually a failing API call during render, not a frontend bug.
- **Do not treat the fallback as an error strategy.**
It keeps a bad deploy serving, it does not make the failure acceptable - the underlying call is still broken for every visitor of that route.

At build time there is no visitor waiting, so [SSG](/frontend/static-site-generation#error-handling) does the opposite:
a route that cannot be rendered is never written as a shell,
and one failure is enough to make the build write nothing and fail.

### Streaming routes recover up to the shell.

A streamed route is rendered up to its shell before the response starts,
while its status can still change.
A failure there - a loader's failed fetch, a render that throws before the shell is ready -
gets the same CSR fallback as a string-rendered route,
and the same `WARN: SSR failed, fallback to CSR` in the log.

::: tip A fetch handled by an [error&nbsp;file](/frontend/validation/errors) is not a fallback
The error page is part of the shell, so the route keeps streaming its server-rendered HTML.
:::

Where the shell ends depends on the framework:

- **React** - React Router loaders run before the render,
and the shell is everything outside Suspense boundaries.
A failed loader fetch falls back, and so does a throw outside any Suspense boundary.
- **Vue** - route loaders run before the render, so a failed loader fetch falls back.
The render itself streams, so a component that throws while rendering is past the shell.
- **Solid** renders lazily: its queries run as the page streams, past the shell.

Past the shell, the status line, headers, and opening HTML are already on the wire -
there is no response left to replace, and no server-side fallback is possible.

A failure there can only be reported, through the [onError](#onerror-hook) hook,
so a streamed route must handle it inside the page itself:

- catch errors in loaders or components and render an explicit error state.
- treat failure as a regular data state: a streamed page should be able to render something for every state its data can be in.
- lean on the framework's containment primitives
    - React contains the failure through the enclosing Suspense boundary:
    the stream survives, the server emits the suspense fallback, and the client retries the subtree,
    where an error boundary takes over (React never renders error boundary fallback HTML on the server);
    - Solid serializes resource errors into the stream and rethrows them during client hydration,
    where an `ErrorBoundary` catches them;
    - Vue has no streaming-side equivalent: `onErrorCaptured` can stop an error from propagating,
    which keeps the stream alive, but no fallback is rendered in that same server pass -
    the failed subtree is simply absent until the boundary takes over on the client.

What an unhandled mid-stream error produces is framework-specific -
a truncated document, a built-in fallback with client-side retry,
or an error deferred to hydration - none of which substitutes for explicit handling.

See [Error Boundaries](/frontend/error-boundaries) for how each framework's boundary behaves during server rendering.

MDX and Svelte folders are unaffected: they render strings only,
so every route recovers through the CSR fallback.

## onError hook

By default, rendering errors are logged to console.
To handle errors in a custom way, you can pass the `onError` method to `renderFactory`.

It is called with the error that ended the render, augmented with `url` property:

```ts [entry/server.ts]
export default renderFactory(() => {
  return {
    renderToString(url, { assets }) {
      return renderToString(
        () => serverRouter(url),
        { headerTags: assets.map(({ tag }) => tag) },
      );
    },
    renderToStream(url, { assets }) {
      return renderToStream(
        () => serverRouter(url),
        { headerTags: assets.map(({ tag }) => tag) },
      );
    },
    onError(error) { // [!code ++:3]
      reportToSentry(error, { url: error.url });
    },
  };
});
```

::: warning It reports, it does not repair
`onError` cannot change the response, patch the markup, or prevent what the render mode already does.
A route that fails before its shell still falls back to CSR;
a streamed route that fails past it still has its shell on the wire.
Returning a value from it changes nothing.
:::

The hook is the way to ship the error to your logger, to Sentry, to OpenTelemetry,
tagged with the URL and whatever request context you already carry.

What to do inside it:

- **Report, don't render.** Log, count, trace, page someone. Keep it cheap -
it runs on the request path, in front of a visitor who is already waiting.
- **Never throw from it.** An `onError` that throws turns one failure into two,
in the one place that was supposed to make failures observable.
- **Tell a fallback from a broken stream.**
A failure before the shell means one visitor got a CSR page;
a failure past a streamed shell means one visitor got a broken document.
They deserve different alert thresholds.

It fires in every environment that renders on the server - including [SSG](/frontend/static-site-generation#error-handling) pre-rendering,
where it runs inside the build, once per route that fails,
before the build reports them together and exits non-zero without writing any output.

## Preview

Because SSR never runs under `pnpm dev`, anything server-rendered is checked against the production build.
[kosmo preview](/dev-build-run/production-preview) does the build for you and rebuilds whenever you save:

:::tabs key:pm variant:code
== npm
```sh
npm run preview
```

== pnpm
```sh
pnpm preview
```

== yarn
```sh
yarn preview
```
:::

Preview listens on [kosmo.previewHost](/essentials/config#project-settings-package-json),
so it runs alongside `pnpm dev` rather than replacing it - keep both open and compare.

A few things that make debugging less painful:

- **Preview one folder.** `pnpm preview front` skips every other source folder.
- **Confirm you are actually seeing SSR.** View source (not the inspector):
a server-rendered page arrives with real markup in `<div id="app">`.
If it arrives empty, the render was skipped or it fell back to CSR.
- **Watch the server's stderr.** A failed fetch during a string render aborts that render
and silently serves the CSR shell - the page still "works",
so the terminal is where the failure shows up.
- **Isolate browser-only code.** `window`/`document` access during render is the most
common SSR-only crash. Move it into an effect (`useEffect`/`onMounted`) or guard it
with `typeof window !== "undefined"`.
- **Reach for a string render first.** If a route misbehaves only when streamed,
drop it back to `"string"` in [renderMode](#selecting-the-render-mode)
to find out whether the bug is in your render or in the streaming path.

## Production Build

:::tabs key:pm variant:code
== npm
```sh
npm run build
```

== pnpm
```sh
pnpm build
```

== yarn
```sh
yarn build
```
:::

Produces an SSR bundle at `dist/<folder>/ssr/server.js`
and the `dist/<folder>/ssr/assets/` folder for hydration.

The SSR bundle also includes the API app. During server rendering the derived
fetch client dispatches to API routes in-process rather than over the network,
so data loading on the server has no HTTP round-trip - and the same bundle serves
API requests on its own port, no separate API process required.

[Isomorphic Fetch ›](/fetch/isomorphic-clients)

## Static Asset Handling

The SSR server serves static files itself, out of the box, from memory - two directories,
each one an allowlist of its own, nothing else in the bundle root is ever exposed:

- `dist/<folder>/ssr/assets/` - content-hashed by Vite, served at `<base>/assets/` with `Cache-Control: public, max-age=31536000, immutable`
- `dist/<folder>/ssr/public/` - a verbatim copy of the folder's `public/` directory (or whatever `publicDir` is set to in `kosmo.config.ts`),
served at `<base>/` with `Cache-Control: no-cache`, since these names are stable and clients must revalidate

Static files take precedence over page routes, exactly as in the dev server.

There is no option to turn that off - and no need to: to keep static requests away from the SSR process entirely,
put a reverse proxy or CDN in front and let it serve both directories directly.

```nginx
location /assets/ {
  alias /srv/app/dist/front/ssr/assets/;
  expires 1y;
  add_header Cache-Control "public, immutable";
}

location / {
  root /srv/app/dist/front/ssr/public;
  try_files $uri @ssr;
}

location @ssr {
  proxy_pass http://ssr_backend;
}
```

## Runtime

The SSR server uses `node:http` which is natively supported by Node, Bun, and Deno.
Same bundle, same behavior, just pick your runtime:

:::tabs key:runtime variant:code
== Node
```sh
# Node
node dist/front/ssr/server.js -p 4556
```

== Bun
```sh
# Bun
bun dist/front/ssr/server.js -p 4556
```

== Deno
```sh
# Deno
deno run -A dist/front/ssr/server.js -p 4556
```
:::

Unix sockets are also supported across all three runtimes:

```sh
node dist/front/ssr/server.js -s /tmp/app.sock
```

## Production Deployment

Deploy behind a reverse proxy such as Nginx or Caddy:

```nginx
upstream ssr_backend {
  server 127.0.0.1:4556;
}

server {
  listen 80;
  server_name example.com;

  location / {
    proxy_pass http://ssr_backend;
  }
}
```

## Development Experience

SSR activates exclusively in production builds. During development:

- Run `pnpm dev` as usual
- Vite handles all requests with HMR
- Client-side rendering provides immediate feedback

When you need the server-rendered page, run [pnpm preview](/dev-build-run/production-preview) -
the production build, rebuilt on every save, on its own port so it sits alongside `pnpm dev`.

## Production Guidelines

- **Test locally before deploying.** Always verify your production bundle renders correctly before pushing to live servers -
`pnpm preview` exists for exactly this.
- **Use streaming for large pages.** Applications with substantial HTML or complex data-fetching chains benefit from `renderToStream` -
users see content faster as it arrives progressively.
- **Monitor process resources.** SSR keeps Node.js processes running continuously. Track memory consumption and implement error handling to prevent leaks.
- **Cache aggressively.** Place a CDN or cache layer in front of your SSR server for infrequently changing routes to reduce server load.
- **Implement error boundaries.** Add error boundaries throughout your application and handle errors in server entry points.
Server errors shouldn't terminate the entire process.
- **Separate SSR and CSR concerns via source folders.** Rather than complex route-level SSR/CSR switching within a single folder,
use KosmoJS's architectural strength: deploy an SSR source folder for marketing content and a CSR source folder for your application.
Cleaner codebases, straightforward maintenance.

## Technical Considerations

- **Browser APIs unavailable during SSR.** Code executing server-side cannot access `window`, `document`, or browser-exclusive APIs.
- **Coordinate async data loading.** Suspense and resources work in SSR contexts,
but complex async patterns require careful attention to ensure data is ready before rendering.
- **Bundle size still matters.** In SSR, initial bundle size affects server memory and startup time.
The hydration bundle still downloads to clients, so optimization remains important.
- **Plan state serialization.** Applications with complex state require proper serialization for hydration.
Each framework handles standard cases automatically, but custom stores or non-serializable data need special attention.
