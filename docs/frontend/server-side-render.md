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
        renderToString, renderToStream, ssr error handling, render errors, react ssr, vue ssr,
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

Besides the renderers, the object `renderFactory` receives may carry an [onError hook](#onerror-hook)
for reporting the errors that fail a request.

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

A redirect for a page route is declared in the route's `index.ts` with `defineRoute`'s `redirect` key.
The same declaration works in React, Solid, Vue, Svelte and MDX.

The value is either a string or a sync/async function:

- a **string** - an absolute path like `/new`, or a fully qualified URL like `https://example.com/new`
- a **function** receiving the route's raw `params` and `query`;
it redirects by throwing a `Response` with a redirect status and a `Location` header

### String redirects

```ts [pages/old/index.ts]
import { defineRoute } from "_/pages";

export default defineRoute<"old">({
  redirect: "/new",
});
```

```ts [pages/docs/index.ts]
import { defineRoute } from "_/pages";

export default defineRoute<"docs">({
  redirect: "https://docs.example.com",
});
```

The string must be an absolute path (starting with `/`) or a fully qualified URL with a protocol.

### Function redirects

```ts [pages/users/[id]/index.ts]
import { defineRoute } from "_/pages";

export default defineRoute<"users/[id]", [string], {
  tab?: string;
}>({
  redirect({ params, query }) {
    if (query.tab === "legacy") {
      throw new Response(null, {
        status: 301,
        headers: { Location: `/users/${params.id}` },
      });
    }
  },
});
```

The function may be sync or async. Redirects normally run before validation,
so the function receives raw, uncoerced `params` and `query`;
throw a `Response` to redirect, or return normally to let the route resolve.

On the server, a matching redirect goes out as a real 3xx with a `Location` header and no HTML,
in string and stream mode alike.
A crawler or `curl` sees the redirect, not a page that navigates away once it loads:

- **The status** on a thrown `Response` is one of `301`, `302`, `303`, `307` or `308`.
- **A thrown `Response` with no `Location`, or with another status,** is not a redirect.
The server answers it with `500: Malformed redirect`.

Streamed routes redirect the same way: the redirect happens while the route resolves,
before the shell goes out.
Past the shell, the status is already sent, and a redirect can no longer become a 3xx.

In `pnpm dev`, and in a folder with SSR off, the same declaration redirects in the browser:
the router navigates, and no 3xx is involved.

## Error Handling

Pages fetch data during server rendering through the same fetch client the browser uses,
dispatched in-process into the API app.
What the server answers depends on the kind of error, and on whether something rendered it.

| What happened | Response | Reported to [onError](#onerror-hook) |
|---|---|---|
| An [error&nbsp;file](/frontend/validation/errors) rendered an operational error, including the root `pages/error.*` fallback | the error page, with the [error's status](#operational-errors-answer-their-status) | no |
| An unmatched URL | the root `pages/error.*` with `kind: "http"` and a 404 error | no |
| An operational error no error file handled | a generic `500` page | yes |
| A render error that reached the server | a generic `500` page | yes |
| A render error the framework recovered from | the page, `200` | [depends on the framework](#what-reaches-onerror) |
| The loader caught the failure itself and rendered something | the page, `200` | no |

No failure is served as a `200` client shell,
so monitors, crawlers and uptime checks see a failure for what it is.

### Operational errors answer their status

A failed fetch, a validation failure, or an explicit `HTTPError` is an **operational error**.

When the route, a layout, or an ancestor has an [error&nbsp;file](/frontend/validation/errors) -
including the root `pages/error.*` fallback -
the framework renders it during SSR, and the server keeps that HTML with the error's status -
the visitor sees the error page, and anything watching statuses sees the failure:

| Error | Status |
|---|---|
| Unmatched URL, rendered by the root `pages/error.*` | `404` - with `kind: "http"` and an `HTTPError` with status `404` |
| `ValidationError` for the route's params | `404` - the URL names nothing |
| `ValidationError` for the route's query | `400` |
| `FetchError` | the status the API answered, `502` when no response was received |
| `HTTPError` | its own status |

An API that answers `404` for a missing record makes the page a `404` too, with your error page on it.

A failure counts once it escapes the route's loader - its fetch, its page contract, its assets.
A loader that catches a failed fetch and returns something else has handled it:
the page renders that, with a `200`.
The same goes for [TanStack Query's](/frontend/tanstack-query#failed-queries-during-ssr) `prefetchQuery`, which never rejects.

### Unhandled failures fail the request

When no error file handles an operational error, or a render error reaches the server renderer,
the server answers a generic `500: Internal Server Error` page.
The error itself goes to the [onError](#onerror-hook) hook, or to the server log without one - never to the visitor.

### Render errors are your responsibility

A component throwing while it renders is handled the way your framework's SSR docs describe:
your job is to guard what can throw and use the framework's error primitives where they apply.

Whether such an error ever reaches the server differs by framework, and KosmoJS leaves it to the framework:

| Framework | Render error during SSR | Framework docs |
|---|---|---|
| React | Inside a Suspense boundary, React recovers: it renders the boundary's fallback and the client renders the subtree - the page is a `200`. A throw outside any Suspense boundary fails the render with a `500`. | [React error boundaries](https://react.dev/reference/react/Component#catching-rendering-errors-with-an-error-boundary) |
| Solid | A throw in the first, synchronous render pass fails the render with a `500`. An `<Errored>` boundary renders its fallback on the server; async read errors inside `<Loading>` are rethrown during hydration, where `<Errored>` catches them. | [Solid `<Errored>`](https://docs.solidjs.com/reference/solid-js/components-jsx/errored) |
| Vue | A string render fails with a `500`. A streamed render fails past its shell: the page is a truncated `200`. `onErrorCaptured` can stop propagation, but its fallback branch is not rendered in that same pass. | [Vue `onErrorCaptured`](https://vuejs.org/api/composition-api-lifecycle.html#onerrorcaptured), [errorHandler](https://vuejs.org/api/application.html#app-config-errorhandler) |
| Svelte | The render fails with a `500`; a `<svelte:boundary>` renders its fallback once the app hydrates. | [Svelte `<svelte:boundary>`](https://svelte.dev/docs/svelte/svelte-boundary) |
| MDX | The Preact render fails with a `500`; a `useErrorBoundary` wrapper works on client hydration. | [Preact error boundaries](https://preactjs.com/guide/v10/debugging/#error-boundaries), [`useErrorBoundary`](https://preactjs.com/guide/v10/hooks/#useerrorboundary) |

No error file catches a render error - error files are for operational errors.
An [error&nbsp;boundary](/frontend/error-boundaries) is the right tool for recoverable rendering errors
in interactive subtrees, and it protects the client render in every framework.

### Streaming routes decide at the shell

A streamed route is rendered up to its shell before the response starts, while its status can still change:
a route failure before the shell fails the request with a `500`,
and an error file rendered before the shell sets the status.

Past the shell, the status line, headers, and opening HTML are already on the wire.
There is no response left to replace and no status left to change: a failure there can only be reported.

Where the shell ends depends on the framework:

- **React** - React Router loaders run before the render,
and the shell is everything outside Suspense boundaries.
A loader failure fails the request or answers its error page's status, as in a string render.
- **Vue** - route loaders run before the render, so loader failures behave as in a string render.
The render itself streams, so a component that throws while rendering is past the shell.
- **Solid** renders lazily: its loaders resolve as the page streams, past the shell.
A streamed Solid route answers `200` whatever its loader does:
an unhandled failure is reported, and an error file renders on the server or once the page hydrates.
Use string rendering where a Solid page must answer its error status.

Render errors past the shell must be handled inside the page itself:

- catch errors in loaders or components and render an explicit error state;
- treat failure as a regular data state: a streamed page should be able to render something for every state its data can be in;
- lean on the framework's containment primitives:
    - React contains the failure through the enclosing Suspense boundary:
    the stream survives, the server emits the suspense fallback, and the client retries the subtree,
    where an error boundary takes over (React never renders error boundary fallback HTML on the server);
    - Solid serializes async read errors into the stream and rethrows them during client hydration,
    where an `<Errored>` boundary catches them;
    - Vue has no streaming-side equivalent: `onErrorCaptured` can stop an error from propagating,
    which keeps the stream alive, but no fallback is rendered in that same server pass -
    the failed subtree is simply absent until the boundary takes over on the client.

See [Error Boundaries](/frontend/error-boundaries) for how each framework's boundary behaves during server rendering.

## onError hook

By default, a request that fails is logged to the server console.
To report errors your own way, return an `onError` method from `renderFactory` in `entry/server.ts`.
It is called with the error, augmented with the request's `url`:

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

It is the way to ship the error to your logger, to Sentry, to OpenTelemetry,
tagged with the URL and whatever request context you already carry.
With it, the server does not log these errors itself.

::: warning It reports, it does not repair
`onError` cannot change the response or patch the markup:
a failed request still answers its `500`, and a streamed route that fails past its shell still has its shell on the wire.
Returning a value from it changes nothing.
:::

The hook is **synchronous**: its return value is not awaited.
An `async` hook that rejects becomes an unhandled rejection instead of being caught by the server.

What to do inside it:

- **Report, don't render.** Log, count, trace, page someone. Keep it cheap -
it runs on the request path, in front of a visitor who is already waiting.
- **Don't throw or return a rejected promise.** A synchronous throw is logged, leaving the original error out of your reporting;
a rejected promise from an async hook is not awaited and becomes an unhandled rejection.

It fires in every environment that renders on the server -
including [SSG](/frontend/static-site-generation#error-handling) pre-rendering,
where it runs inside the build, once per unhandled route failure.
An error rendered by an error file is not reported.

### What reaches onError

`onError` hears only what reaches the server,
and what reaches the server is up to each framework:

| | Unhandled operational error | Error rendered by an error file | Render error the framework recovered from | Failure past a streamed shell |
|---|---|---|---|---|
| React | yes | no - it answers its status | streamed: yes; string: no | yes |
| Solid | yes | no | no - contained by `<Errored>` / `<Loading>` | yes, including loader failures |
| Vue | yes | no | - (a render error fails the render) | yes |
| Svelte, MDX | yes | no | - (a render error fails the render) | - (string only) |

- **React** recovers from render errors inside Suspense boundaries.
A streamed render hands each of them to `onError` - the page still answers `200`.
The string renderer has no such hook: in a string render, React's recovered errors never reach the server.
- **Solid** contains errors in its boundaries:
an error an `<Errored>` boundary rendered, or one deferred to hydration by `<Loading>`, is the page's, not the server's.
A streamed route's loader failure resolves past the shell, so it arrives as a report rather than a `500`.
- **Vue, Svelte and MDX** do not recover on the server: a render error fails the render,
and arrives as a failed request - or, for a Vue route past its streamed shell, as a report.

Errors rendered by an error file are never reported: the page shows them,
and the status carries them to whatever watches responses.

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
A missing server-rendered body or a 500 means the server render did not produce a page.
- **Watch the server's stderr.** A render failure that reaches the server is logged
and fails the request with a 500 - check that line first.
- **Isolate browser-only code.** `window`/`document` access during render is the most
common SSR-only crash. Move it into an effect (`useEffect`/`onSettled`) or guard it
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
- **Handle render errors in each framework.** A render failure is your responsibility:
guard what can throw, use the framework's error primitives, and make sure server errors do not terminate the process.
- **Separate SSR and CSR concerns via source folders.** Rather than complex route-level SSR/CSR switching within a single folder,
use KosmoJS's architectural strength: deploy an SSR source folder for marketing content and a CSR source folder for your application.
Cleaner codebases, straightforward maintenance.

## Technical Considerations

- **Browser APIs unavailable during SSR.** Code executing server-side cannot access `window`, `document`, or browser-exclusive APIs.
- **Coordinate async data loading.** Async computations and loading boundaries work in SSR contexts,
but complex async patterns require careful attention to ensure data is ready before rendering.
- **Bundle size still matters.** In SSR, initial bundle size affects server memory and startup time.
The hydration bundle still downloads to clients, so optimization remains important.
- **Plan state serialization.** Applications with complex state require proper serialization for hydration.
Each framework handles standard cases automatically, but custom stores or non-serializable data need special attention.
