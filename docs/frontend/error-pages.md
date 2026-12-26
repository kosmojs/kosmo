---
title: Error Pages
description: >-
    KosmoJS uses one error-page convention: error.* files.
    Per-route error.* files handle data-layer failures for their subtrees,
    while the root pages/error.* is the fallback for routes without one
    and renders unmatched URLs as a 404.
head:
  - - meta
    - name: keywords
      content: >-
        404 page, not found page, custom 404, unmatched route, catch-all route,
        not-found.tsx equivalent, error pages, error.tsx, error.vue, error.svelte, error.mdx,
        operational error pages, default error page, root error page,
        ssr 404 status, spa fallback, kosmojs error pages
---

KosmoJS uses one error-page convention: `error.*`.

- **A per-route error file** - `error.*` next to a route's `index.ts`,
rendered when the route matched but its data layer failed.
- **The root error file** - `pages/error.*` at the root of a source folder.
It renders operational errors for routes without a nearer error file,
and unmatched URLs as a 404.

Both are `error.*` files and receive the same props.
Per-route error files are seeded when created empty, like `page.*` and `layout.*`.
The root boilerplate includes a 404 branch for unmatched URLs;
otherwise it behaves like any other error file.

## Operational error pages

An `error.tsx` (or `.vue`, `.svelte`, `.mdx`) sits next to its `index.ts`
and renders when that route's data layer fails.

It catches only **operational errors** - a `ValidationError` from params or query,
a `FetchError` from a loader or fetch client, or an explicit `HTTPError` - not rendering bugs.

The nearest error file at or above the failed route wins, so one file can cover a whole subtree.
The chain ends at the root `pages/error.*`, which covers every route with no nearer file.
An error file receives `kind`, `error`, `reset`, `params`, and `query`,
and renders inside the route's layouts.
`params` and `query` are the router's raw, uncoerced values - not the validated loader context.
Error files are UI-only: they do not load route data and `useLoaderData()` is page-only.

Operational error pages are how data-layer failures stay on the page:
during SSR a handled failure keeps the server-rendered HTML instead of failing the request,
answering [the error's status](/frontend/server-side-render#operational-errors-answer-their-status) -
`404` for invalid params, say - and during client navigation the same file renders in place of the failed page.

A rendering bug still belongs to an [error&nbsp;boundary](/frontend/error-boundaries).

[Details&nbsp;›](/frontend/validation/errors)

## The root error page

Every frontend source folder gets one, at the root of `pages/`:

| Framework | File |
|---|---|
| React | `pages/error.tsx` |
| SolidJS | `pages/error.tsx` |
| Vue | `pages/error.vue` |
| Svelte | `pages/error.svelte` |
| MDX | `pages/error.mdx` |

It is **seeded when the folder is created** with a placeholder you are expected to replace,
and is seeded again if missing on the next build.
Once present it is an ordinary source file: later boilerplate passes never overwrite it.

Its seeded boilerplate branches on unmatched URLs - `kind: "http"` with `error.status === 404` -
before falling back to the generic error UI.
Per-route `error.*` files do not get that branch; they only handle matched routes.

:::tabs key:frontend variant:code
== React
```tsx
// React: pages/error.tsx
import { errorPageFactory } from "_/pages";

export default errorPageFactory((props) => {
  if (props.error.status === 404) {
    return (
      <main>
        <h1>404 - Not Found</h1>
        <a href="/">Back home</a>
      </main>
    );
  }

  return (
    <main>
      <h1>Something went wrong</h1>
      <p>{props.error.message || "Unknown error occurred"}</p>
      {props.reset ? (
        <button type="button" onClick={props.reset}>
          Try again
        </button>
      ) : null}
    </main>
  );
});
```
== Solid
```tsx
// Solid: pages/error.tsx
import { errorPageFactory } from "_/pages";

export default errorPageFactory((props) => {
  if (props.error.status === 404) {
    return (
      <main>
        <h1>404 - Not Found</h1>
        <a href="/">Back home</a>
      </main>
    );
  }

  return (
    <main>
      <h1>Something went wrong</h1>
      <p>{props.error.message || "Unknown error occurred"}</p>
      {props.reset ? (
        <button type="button" onClick={props.reset}>
          Try again
        </button>
      ) : null}
    </main>
  );
});
```
== Vue
```vue
<!-- Vue: pages/error.vue -->
<script setup lang="ts">
import type { PageErrorProps } from "kosmojs";

const props = defineProps<PageErrorProps>();
</script>

<template>
  <main v-if="props.error.status === 404">
    <h1>404 - Not Found</h1>
    <a href="/">Back home</a>
  </main>
  <main v-else>
    <h1>Something went wrong</h1>
    <p v-text="props.error.message || 'Unknown error occurred'"></p>
    <button v-if="props.reset" type="button" @click="props.reset">
      Try again
    </button>
  </main>
</template>
```
== Svelte
```svelte
<!-- Svelte: pages/error.svelte -->
<script lang="ts">
    import type { PageErrorProps } from "kosmojs";

  let { error, reset }: PageErrorProps = $props();
  const message = $derived(error.message || "Unknown error occurred");
</script>

{#if error.status === 404}
  <main>
    <h1>404 - Not Found</h1>
    <a href="/">Back home</a>
  </main>
{:else}
  <main>
    <h1>Something went wrong</h1>
    <p>{message}</p>
    {#if reset}
      <button type="button" onclick={reset}>Try again</button>
    {/if}
  </main>
{/if}
```
== MDX
```mdx
{/* MDX: pages/error.mdx */}
import { usePageError } from "_/use";

export default function PageError() {
  const pageError = usePageError();

  if (!pageError) {
    return <p>Something went wrong.</p>;
  }

  const { error, reset } = pageError;

  if (error.status === 404) {
    return (
      <main>
        <h1>404 - Not Found</h1>
        <a href="/">Back home</a>
      </main>
    );
  }

  return (
    <main>
      <h1>Something went wrong</h1>
      <p>{error.message || "Unknown error occurred"}</p>
      {reset ? (
        <button type="button" onClick={reset}>
          Try again
        </button>
      ) : null}
    </main>
  );
}
```
:::

## How it is resolved

The root error file is the end of the error-file chain:
a route uses its own `error.*` or the nearest one in an ancestor folder;
when none exists, the root `pages/error.*` handles the failure.

It is not a route and never appears in the typed [Link](/frontend/link-navigation) route map -
there is no route name to link to.

- **For a matched route failure**, it renders like any other error file,
inside that route's layouts.
- **For an unmatched URL**, no route matched, so there is no route or layout to render.
Only [app.*](/frontend/layouts#global-layout-via-app-file) wraps the root error page.

It is imported through the generated error-page map in both the client and SSR bundles,
so the server can render it without a dynamic import.

## Unmatched URLs and 404

There is no separate `404` kind and no separate `pages/404.*` file.
For an unmatched URL, the server renders the root error file with:

- `kind: "http"`
- `error`: an `HTTPError` with `status: 404`

The root error page's seeded 404 branch checks that status and renders the not-found UI;
anything else falls through to its normal error branch.
Every error file still uses `kind: "http"` for explicit `HTTPError`s thrown by application code,
including a route that throws `new HTTPError([404, "Not found"])`.

## CSR, SSR and SSG

The same root error page handles unmatched URLs in every mode -
what differs is the **HTTP status** the visitor actually receives:

| Mode | Renders the root error page | HTTP status |
|---|---|---|
| CSR | ✅ client router's catch-all renders it | whatever served the SPA fallback - normally **200** |
| SSR | ✅ rendered on the server | **404** |
| SSG | ❌ no `404.html` is emitted | your static host decides |

::: warning A client-rendered 404 is not a 404 to a crawler
Under CSR the host has already answered - typically `200 OK` with `index.html` - before the client router decides nothing matched.
The visitor sees the right page; a crawler or an uptime check sees a success.
If correct status codes matter (SEO, monitoring), either enable [SSR](/frontend/server-side-render) for that folder,
or configure the fallback at the host/proxy level to return 404 for unknown paths.
:::

For [SSG](/frontend/static-site-generation) folders, nothing is pre-rendered for unmatched paths -
static hosts have their own not-found configuration (`404.html` on GitHub Pages and Netlify, `error_page` in Nginx, and so on).
Point it at whatever your host expects.

## What the root error page is not

- **Not for API 404s.** A missing record behind `/api/users/[id]` is a backend concern:
return a declared `[404, "json", ...]` response variant, or let it reach [api/errors.ts](/backend/error-handling).
Requests under `backend.base` never render a page.
- **Not a render-error handler.** If a page throws while rendering,
that is an [error boundary](/frontend/error-boundaries)'s job.
- **Not a separate not-found convention.** There is no per-route `not-found` file as in Next's App Router.
Unmatched URLs and route errors without a nearer error file share the root `pages/error.*`.
Different source folders have their own, which is usually the distinction you actually wanted.
[Migration&nbsp;Tips&nbsp;›](/essentials/migration-tips#loading-tsx-error-tsx-not-found-tsx)

## Triggering a 404 deliberately

There is no `notFound()` helper. A route that exists but has nothing to show is a normal render decision:
branch in the component and render your own not-found UI,
declare a route redirect with `defineRoute`'s [redirect](/frontend/server-side-render#redirects) key,
or throw `new HTTPError([404, "Not found"])` from the loader to reach the nearest error file.
The root error page's 404 branch is reserved for URLs that match no route at all.
