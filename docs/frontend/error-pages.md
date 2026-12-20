---
title: Error Pages
description: >-
    KosmoJS supports two error-page conventions - the global pages/404 catch-all
    and per-route operational error.* files. Where they live, how they are registered,
    and how they behave under CSR, SSR and SSG.
head:
  - - meta
    - name: keywords
      content: >-
        404 page, not found page, custom 404, unmatched route, catch-all route,
        not-found.tsx equivalent, error pages, 404.tsx, 404.vue, 404.svelte, 404.mdx,
        operational error pages, error.tsx, error.vue, error.svelte, error.mdx,
        ssr 404 status, spa fallback, kosmojs error pages
---

KosmoJS supports two kinds of error pages:

- **A global 404 page** - `pages/404.*` at the root of a source folder,
rendered by the router's catch-all when no route matches.
- **A per-route operational error page** - `error.*` next to the route's `index.ts`,
rendered when the route matched but its data layer failed.

They answer different questions: the 404 handles "there is no such route",
while an `error.*` file handles "the route exists, but validation, its loader,
or a fetch call failed before the page could render".

## Operational error pages

A per-route `error.tsx` (or `.vue`, `.svelte`, `.mdx`) sits next to its `index.ts`
and renders when that route's data layer fails.

It catches only **operational errors** - a `ValidationError` from params or query,
a `FetchError` from a loader or fetch client, or an explicit `HTTPError` - not rendering bugs.

The nearest error file at or above the failed route wins, so one file can cover a whole subtree.
It receives `kind`, `error`, `reset`, `params`, and `query`, and renders inside the route's layouts.
`params` and `query` are the router's raw, uncoerced values - not the validated loader context.
Error files are UI-only: they do not load route data and `useLoaderData()` is page-only.

Operational error pages are how data-layer failures stay on the page:
during SSR a handled failure keeps the server-rendered HTML instead of failing the request,
answering [the error's status](/frontend/server-side-render#operational-errors-answer-their-status) -
`404` for invalid params, say - and during client navigation the same file renders in place of the failed page.

A rendering bug still belongs to an [error&nbsp;boundary](/frontend/error-boundaries).

[Details&nbsp;›](/frontend/validation/errors)

## The 404 page

Every frontend source folder gets one, at the root of `pages/`:

| Framework | File |
|---|---|
| React | `pages/404.tsx` |
| SolidJS | `pages/404.tsx` |
| Vue | `pages/404.vue` |
| Svelte | `pages/404.svelte` |
| MDX | `pages/404.mdx` |

It is **seeded once when the folder is created**, carrying a placeholder you are expected to replace.
From that point it is an ordinary source file: it is never re-seeded, never overwritten by a later boilerplate pass.

:::tabs key:frontend variant:code
== React
```tsx
// React: pages/404.tsx
export default function NotFound() {
  return (
    <main>
      <h1>404 - Not Found</h1>
      <a href="/">Back home</a>
    </main>
  );
}
```
== Solid
```tsx
// Solid: pages/404.tsx
export default function NotFound() {
  return (
    <main>
      <h1>404 - Not Found</h1>
      <a href="/">Back home</a>
    </main>
  );
}
```
== Vue
```vue
<!-- Vue: pages/404.vue -->
<template>
  <main>
    <h1>404 - Not Found</h1>
    <a href="/">Back home</a>
  </main>
</template>
```
== Svelte
```svelte
<!-- Svelte: pages/404.svelte -->
<main>
  <h1>404 - Not Found</h1>
  <a href="/">Back home</a>
</main>
```
== MDX
```mdx
{/* MDX: pages/404.mdx */}

# 404 - Not Found

[Back home](/)
```
:::

## How it is registered

It is appended to the folder's route list as the router's **catch-all (`path: "*"`), always last**,
so it matches only after every real route has failed to.

You never register it yourself and it never appears in the typed [Link](/frontend/link-navigation) route map -
there is no route name to link to.

Two consequences worth knowing:

- **The app file wraps it; layouts do not.** The catch-all is a top-level sibling of your routes,
so [app.*](/frontend/layouts#global-layout-via-app-file) - your global shell, nav, providers -
still renders around it, but no `layout.*` does.
A 404 under `/dashboard/anything` gets the app shell, not the dashboard layout.

- **It is lazy-loaded on the client** like any other page, and imported eagerly into the SSR bundle
so the server can render it without a dynamic import.

## CSR, SSR and SSG

The same component is used in every mode - what differs is the **HTTP status** the visitor actually receives:

| Mode | Renders the page | HTTP status |
|---|---|---|
| CSR | ✅ client router matches the catch-all | whatever served the SPA fallback - normally **200** |
| SSR | ✅ rendered on the server | **404** |
| SSG | ❌ no `404.html` is emitted | your static host decides |

::: warning A client-rendered 404 is not a 404 to a crawler
Under CSR the host has already answered - typically `200 OK` with `index.html` - before your router decides nothing matched.
The visitor sees the right page; a crawler or an uptime check sees a success.
If correct status codes matter (SEO, monitoring), either enable [SSR](/frontend/server-side-render) for that folder,
or configure the fallback at the host/proxy level to return 404 for unknown paths.
:::

For [SSG](/frontend/static-site-generation) folders, nothing is pre-rendered for unmatched paths -
static hosts have their own not-found configuration (`404.html` on GitHub Pages and Netlify, `error_page` in Nginx, and so on).
Point it at whatever your host expects.

## What the 404 page is not

- **Not for API 404s.** A missing record behind `/api/users/[id]` is a backend concern:
return a declared `[404, "json", ...]` response variant, or let it reach [api/errors.ts](/backend/error-handling).
Requests under `backend.base` never render a page.
- **Not a render-error handler.** If a page throws while rendering,
that is an [error boundary](/frontend/error-boundaries)'s job.
- **Not a data-layer failure handler**; that belongs to a per-route [error&nbsp;file](/frontend/validation/errors).
- **Not `not-found.tsx`.** There is no per-route not-found convention as in Next's App Router -
one 404 page serves the whole source folder.
Different folders have their own, which is usually the distinction you actually wanted.
[Migration&nbsp;Tips&nbsp;›](/essentials/migration-tips#loading-tsx-error-tsx-not-found-tsx)

## Triggering it deliberately

There is no `notFound()` helper. A route that exists but has nothing to show is a normal render decision -
branch in the component and render your own not-found UI,
or declare a route redirect with `defineRoute`'s [redirect](/frontend/server-side-render#redirects) key.
The catch-all page is reserved for URLs that match no route at all.
