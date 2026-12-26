---
title: Navigation
description: >-
    Unified typed navigation across React, SolidJS, Vue, Svelte and MDX -
    the Link component and useNavigate() hook share the same route tuple,
    with compile-time validation, query handling and client-side routing.
head:
  - - meta
    - name: keywords
      content: >-
        react navigation, solidjs navigation, vue router, svelte navigation, mdx navigation,
        useNavigate, typed links, NavigationTarget, type-safe links, route autocomplete,
        query params, client-side navigation, kosmojs navigation
---

Navigation is unified across every framework:
`Link` in markup and `useNavigate()` in code share the same typed route tuple.

`Link` is wired by each frontend engine at `_/components/Link`,
with a thin wrapper at `components/Link.{tsx,vue,svelte}` in your source folder for styling and app defaults.

In React, SolidJS and Vue the engine base wraps the framework's router link;
on Svelte and MDX it renders a plain `<a>` that KosmoJS navigates client-side.

`useNavigate()` is imported from `_/use` and returns a function for navigating from code -
in an event handler, an effect, or after an await.

Both know your complete route structure and parameters via the `NavigationTarget` type,
delivering autocomplete and type checking throughout your navigation code.

## Link navigation

The API is consistent across all frameworks - a `to` prop accepting a typed tuple,
an optional `query` prop for search parameters, and standard router props passed through:

:::tabs variant:code
== Menu.tsx
```tsx
// Menu.tsx
import Link from "@/components/Link";

export default function Menu() {
  return (
    <nav>
      {/* Navigate to a static route */}
      <Link to={["index"]}>Home</Link>

      {/* Navigate with a required parameter */}
      <Link to={["users/[id]", 123]}>User Profile</Link>

      {/* Navigate with a parameter and query string */}
      <Link to={["posts/[slug]", "hello-world"]} query={{ ref: "sidebar" }}>
        Blog Post
      </Link>
    </nav>
  );
}
```

== Menu.vue
```vue
<!-- Menu.vue -->
<script setup lang="ts">
import Link from "@/components/Link.vue";
</script>

<template>
  <nav>
    <!-- Navigate to a static route -->
    <Link :to="['index']">Home</Link>

    <!-- Navigate with a required parameter -->
    <Link :to="['users/[id]', 123]">User Profile</Link>

    <!-- Navigate with a parameter and query string -->
    <Link :to="['posts/[slug]', 'hello-world']" :query="{ ref: 'sidebar' }">
      Blog Post
    </Link>
  </nav>
</template>
```

== Menu.svelte
```svelte
<!-- Menu.svelte -->
<script lang="ts">
import Link from "@/components/Link.svelte";
</script>

<nav>
  <!-- Navigate to a static route -->
  <Link to={["index"]}>Home</Link>

  <!-- Navigate with a required parameter -->
  <Link to={["users/[id]", 123]}>User Profile</Link>

  <!-- Navigate with a parameter and query string -->
  <Link to={["posts/[slug]", "hello-world"]} query={{ ref: "sidebar" }}>
    Blog Post
  </Link>
</nav>
```
:::

### Client-Side Navigation

React, SolidJS and Vue navigate through their own routers.

Svelte and MDX have no third-party router.
There, `Link` renders a plain `<a>`, and KosmoJS intercepts navigations
with the browser's [Navigation API](https://developer.mozilla.org/en-US/docs/Web/API/Navigation_API).

One listener covers link clicks, back and forward, `location.assign()`
and GET form submissions, so a hand-written `<a href>` navigates client-side too.

On every navigation the router matches the URL, runs the loaders, then re-renders:

- **Layouts shared by both routes stay mounted**, with their state.
- **The page mounts anew**, even when only the query changed,
so a page reads its route once, at init, and is never stale.
- **Scroll** goes to the top (or the `#fragment`) for a new entry,
and back to where it was for back and forward, once the new page is in the DOM.

What stays a full page load, served by the server:

- a URL no route of this source folder matches -
another source folder, or a missing page, which gets the server's 404;
- a fragment-only change, a download, a POST form and a reload;
- a link marked `data-reload`, for a page that must come from the server:

```svelte
<Link to={["reports/export"]} data-reload>Export</Link>
```

`data-reload` is read through `NavigateEvent.sourceElement`, still marked experimental.
A browser that does not expose it navigates such a link client-side.

A click that starts a newer navigation before the previous one rendered
aborts the previous one: the route loader's context gets an aborted `signal`,
and it never renders over the newer page.
[Details&nbsp;›](/frontend/data-loaders#cancelled-navigations)

If resolving fails - a route chunk that no longer exists after a deploy, a loader that throws -
the page reloads, so the server renders the URL the address bar already shows.

::: info Browsers without the Navigation API
Nothing is intercepted and every link is a full page load -
SSR or the CSR shell renders it, the app keeps working.
The Navigation API is in every major engine since early 2026.
:::

## Navigating from code

Every engine exports `useNavigate` from `_/use`, taking the same tuple as `Link`:

```tsx
import { useNavigate } from "_/use";

export default function Menu() {
  const navigate = useNavigate();

  return (
    <button
      onClick={() => navigate(["users/[id]", 123], { query: { tab: "posts" } })}
    >
      Open user
    </button>
  );
}
```

Call the hook during render; the returned function can be called anywhere -
an event handler, an effect, after an await.

Each framework uses its own router. Svelte and MDX resolve once the destination renders;
Solid navigates synchronously, so the shared return type is `void | Promise<void>`.
`await navigate(["login"], { replace: true })` still works everywhere.

The `useParams` and `useSearchParams` hooks also expose a setter as the second element of their tuple -
`setParams` / `setQuery` navigate to the same route with updated params or query values,
using each framework's own router.

The different shapes reflect different jobs:

- `navigate` targets any route, so it takes the same full tuple as `Link` -
route name first, then every param in declaration order.
- `setParams` stays on the current route and merges over its params,
so a partial object can update params selectively and leave the rest alone.
[Details&nbsp;›](/frontend/hooks#useparams)

## NavigationTarget Type

Both `Link`'s `to` prop and `useNavigate()` take `NavigationTarget` -
a discriminated union derived from your route structure:

```ts
export type NavigationTarget =
  | ["index"]
  | ["users/[id]", id: string | number]
  | ["posts/[slug]", slug: string]
  // ... all other routes
```

Typing the first array element triggers TypeScript's IntelliSense with valid route suggestions.
Selecting a parameterized route requires providing those parameters as subsequent array elements - the type system enforces this.

Renaming a route directory produces TypeScript errors at every `Link` or `useNavigate()` referencing the old name,
turning refactors into an automated checklist.

`_/components/Link` exports the default `LinkComponent` and `LinkProps`.
The seeded `components/Link.*` wrapper imports both and forwards its props:

```tsx
import LinkComponent, { type LinkProps } from "_/components/Link";

export default function Link(props: LinkProps) {
  return <LinkComponent {...props} />;
}
```

Custom wrappers can import the same pair from `_/components/Link`.
