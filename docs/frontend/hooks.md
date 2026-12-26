---
title: The _/use Hooks
description: >-
    Reference for the derived _/use module - useLoaderData, useParams, useRoute,
    useParamsEntries, useSearchParams, useFrontmatter and useNavigate -
    provided by every frontend engine for React, SolidJS, Vue, Svelte and MDX.
head:
  - - meta
    - name: keywords
      content: >-
        _/use, useLoaderData, useParams, useRoute, useSearchParams, useFrontmatter,
        useParamsEntries, useNavigate, vue hooks, svelte hooks, mdx hooks, solid hooks,
        react hooks, kosmojs hooks
---

`_/use` is a small derived module holding the hooks a page and its layouts need.
Every frontend engine seeds one for its folder, exporting the same hooks across frameworks.

The unified `useParams` and `useSearchParams` hooks return a `[getter, setter]` tuple.
- The getter is the coerced value from the page's route contract when used in a page;
the route's loader has already validated it.
- The setter navigates to the same route with updated params or query values.

`useLoaderData` reads the typed result of the loader defined in the route's `index.ts`.

::: tip Native first
`_/use` is additive. Every framework keeps its native router, reactive model, components, and hooks in full -
nothing is overridden, patched, or otherwise touched.
The unified utilities exist for a consistent developer experience
and to reduce friction when one project uses different frameworks across source folders.
Each framework's own router hooks remain available directly when raw values are wanted.
:::

::: tip Layouts and error pages are UI-only - `useLoaderData` is page-only
**A layout stays mounted across param/query changes by design**.
A layout with loader data would have to re-render and refetch on every change.

If a layout deliberately needs live route params/location,
use `useRoute()` from `_/use` or the framework's native hooks directly -
an intentional escape hatch, not architecture.

If some part of a layout should render based on a param,
move that part into the page - keep layouts lean and stable.
[Details&nbsp;›](#hooks-in-a-layout)
:::

## What each engine provides

| | React | SolidJS | Vue | Svelte | MDX |
|---|:---:|:---:|:---:|:---:|:---:|
| `_/use` exists | ✅ | ✅ | ✅ | ✅ | ✅ |
| `useLoaderData` | ✅ | ✅ | ✅ | ✅ | ✅ |
| `useParams` | ✅ | ✅ | ✅ | ✅ | ✅ |
| `useSearchParams` | ✅ | ✅ | ✅ | ✅ | ✅ |
| `useRoute` | ✅ | ✅ | ✅ | ✅ | ✅ |
| `useParamsEntries` | ✅ | ✅ | ✅ | ✅ | ✅ |
| `useFrontmatter` | – | – | – | – | ✅ |
| `useNavigate` | ✅ | ✅ | ✅ | ✅ | ✅ |

Raw router access is still one import away:

| Need | React | SolidJS | Vue |
|---|---|---|---|
| raw route params | `useParams` from `react-router` | `useParams` from `@solidjs/router` | `useRoute().params` from `vue-router` |
| raw search params | `useSearchParams` from `react-router` | `useSearchParams` from `@solidjs/router` | `useRoute().query` from `vue-router` |

## `useLoaderData`

```ts
useLoaderData<RouteName>(): LoaderDataMap[RouteName]
```

Reads the typed result of the loader declared in that route's `index.ts`:

```ts
// pages/users/[id]/index.ts
import { defineRoute } from "_/pages";

export default defineRoute<"users/[id]", [number]>({
  load: "users/[id]",
});
```

```tsx
// pages/users/[id]/page.tsx
import { useLoaderData } from "_/use";

export default function UserPage() {
  const user = useLoaderData<"users/[id]">();
  return <h1>{user.name}</h1>;
}
```

`LoaderDataMap` is derived from the route's `load` declaration -
the named API route's `ResponseT[...]["GET"]`,
or a function loader's explicit return annotation -
so the hook result matches what the loader resolves to,
with no annotation at the call site.

:::tabs key:frontend variant:code
== React
```tsx
import { useLoaderData } from "_/use";

export default function Page() {
  const user = useLoaderData<"users/[id]">();
  return <h1>{user.name}</h1>;
}
```

== Solid
```tsx
import { Loading } from "solid-js";
import { useLoaderData } from "_/use";

export default function Page() {
  // Solid's hook returns a reactive accessor
  const user = useLoaderData<"users/[id]">();
  return (
    <Loading fallback={<div>Loading...</div>}>
      <h1>{user()?.name}</h1>
    </Loading>
  );
}
```

== Vue
```vue
<script setup lang="ts">
import { useLoaderData } from "_/use";

const user = useLoaderData<"users/[id]">();
</script>

<template>
  <h1>{{ user.name }}</h1>
</template>
```

== Svelte
```svelte
<script lang="ts">
import { useLoaderData } from "_/use";

const user = useLoaderData<"users/[id]">();
</script>

<h1>{user.name}</h1>
```

== MDX
```mdx
import { useLoaderData } from "_/use";

export const User = () => {
  // .mdx is not TypeScript - no type argument, the result is untyped
  const user = useLoaderData();
  return <h1>{user.name}</h1>;
};

<User />
```
:::

In SolidJS the hook returns a reactive accessor;
read it as `user()`. It suspends to the nearest `<Loading>` boundary
and propagates errors to the nearest `<Errored>` boundary.

In the other frameworks the loader resolves before render and the hook returns the value directly.

### `useLoaderData()` belongs in page components

Layouts and error pages are UI-only and have no route loader data to read;
calling the hook there returns nothing usable and should be avoided.

If a layout genuinely needs data, it may call a fetch client directly.

## `useParams`

```ts
useParams<RouteName>(): [ParamsMap[RouteName], SetParams<ParamsMap[RouteName]>]
```

The hook returns `[params, setParams]`.
The getter reads the page's `index.ts` params contract and coerces the values the route already validated -
so `[number]` comes back as `number`, not `"123"`.

Splat params are normalized as well: a `{...path}` route exposes the value under the declared name,
as an array of segments, not the router's slash-joined string.

The setter accepts a partial params object, merged over the current params,
and navigates to the same route with its own router.
It takes an optional `{ query?, replace? }` second argument;
the current query is preserved when `query` is omitted.

The object form is intentional: `setParams` stays on the current route,
so it can update one param selectively and keep the rest.
`useNavigate` takes a full tuple instead because it targets any route -
route name first, then every param in declaration order, the same as `Link`.

::: tip Not in layouts
In a layout there is no page schema: the hook returns the router's raw values.
That also skips splat normalization - in React, a layout keeps React Router's native `params["*"]`.
:::

```tsx
import { useParams } from "_/use";

export default function UserPage() {
  const [params, setParams] = useParams<"users/[id]">();

  return (
    <button onClick={() => setParams({ id: params.id + 1 })}>
      User {params.id}
    </button>
  );
}
```

The route name indexes the generated `ParamsMap`; its params type, refinements included,
is the return type:

```svelte
<script lang="ts">
import { useParams } from "_/use";

const [params, setParams] = useParams<"blog/[slug]">();
</script>

<button onclick={() => setParams({ slug: "next" })}>
  {params.slug}
</button>
```

In Solid, read the property at render time (`params.id`).
Destructuring the value (`const [{ id }] = ...`) takes a one-time snapshot,
and Solid can reuse the page component for same-route navigation.

MDX has no TypeScript type arguments, so an MDX page calls `useParams()` untyped.

The framework's native hook still returns the router's raw values.

For route loaders, the same validated params are passed directly in the loader context from `index.ts` -
no hook needed.
[Details&nbsp;›](/frontend/validation/params)

## `useSearchParams`

```ts
useSearchParams<RouteName>(): [QueryMap[RouteName], SetSearchParams<QueryMap[RouteName]>]
```

Returns `[query, setQuery]`.
The getter is the current query as coerced values from the page's query type -
`number` and `boolean` keys are converted, and undeclared keys pass through
because the query object is open.

The route has already validated the query; the hook only coerces it.

> In a layout, as with `useParams`, values are the router's raw values, not validated, not coerced.

The setter accepts a partial query object, merged into the current query,
and navigates to the same route with the owning framework's router.
Values of `undefined`, `null`, `""` or an empty array remove the key.
It takes an optional `{ replace?: boolean }` second argument.

```tsx
import { useSearchParams } from "_/use";

export default function UsersPage() {
  const [query, setQuery] = useSearchParams<"users">();

  return (
    <button onClick={() => setQuery({ page: query.page + 1 })}>
      Page {query.page}
    </button>
  );
}
```

The route name indexes the generated `QueryMap`. MDX calls it without a type argument.

The framework's native search-param hook still returns raw router values.
[Query&nbsp;validation&nbsp;›](/frontend/validation/query)

## `useRoute`

Provided by every frontend engine. Returns the whole route context in one object -
`name`, raw `params`, `paramsEntries`, `searchParams`, `loaderData`, and on MDX also `frontmatter`.

Useful in a shared component (a breadcrumb, a title bar) that needs to know where it is
without being handed props:

```tsx
import { useRoute } from "_/use";

export default function Breadcrumb() {
  const { name, params } = useRoute();
  // ...
}
```

## `useParamsEntries`

Provided by every frontend engine. Returns `[keys, values]` -
both arrays in the order the route declares its parameters,
which is exactly the order a fetch client expects:

```ts
const [keys, values] = useParamsEntries<"users/[id]/posts/[postId]">();
await fetchClients["users/[id]/posts/[postId]"].GET(values);
```

In MDX, call `useParamsEntries()` without the type argument -
the returned order is still correct, it is just untyped.

Prefer this over rebuilding an array from `useParams()`.
Object key order is insertion order in practice,
but it is not tied to how the route declares its parameters -
`useParamsEntries` is correct by construction.

Route loaders don't need it: their context already contains the typed `params` map.

## `useFrontmatter`

Provided by the MDX engine only. Reads the current page's YAML frontmatter,
for dynamic head content or conditional rendering in a layout:

```mdx
import { useFrontmatter } from "_/use";

export const Header = () => {
  const { title } = useFrontmatter();
  return title ? <h1>{title}</h1> : null;
};
```

[Details&nbsp;›](/frontend/mdx#frontmatter-head-injection)

## `useNavigate`

Provided by every frontend engine.
Returns a function that navigates to a route by the same typed tuple `Link` takes:

```ts
useNavigate(): (
  to: NavigationTarget,
  opt?: { query?: Record<string | number, unknown>; replace?: boolean },
) => void | Promise<void>
```

```tsx
import { useNavigate } from "_/use";

export default function OpenPosts() {
  const navigate = useNavigate();
  return (
    <button
      onClick={() =>
        navigate(["users/[id]", 123], { query: { tab: "posts" } })
      }
    >
      Open Posts
    </button>
  );
}
```

Call the hook during render; the returned function can be called anywhere -
an event handler, an effect, or after an await.

Each framework navigates through its own router. Svelte and MDX resolve once the destination renders;
Solid navigates synchronously, so the shared return type is `void | Promise<void>`.

The tuple carries the route name and every param in declaration order because `navigate` can target any route.
The `useParams` setter takes a partial object instead because it stays on the current route
and may update params selectively.
[Details&nbsp;›](/frontend/navigation#navigating-from-code)

## Hooks in a Layout

A client-side navigation keeps shared layouts mounted,
so a layout must read the route in a way that follows it.
Whether the page itself is recreated depends on the framework and the route.
[Details&nbsp;›](/frontend/navigation#client-side-navigation)

**React** - hooks run on every render, and the router updates the mounted layout,
so `useRoute` and the tuple getters read the current route.

**Vue** - `useRoute()` from `_/use` is a live view: read `route.name`, `route.params`,
and `route.searchParams` in a template or computed. The tuple getters of `useParams` and
`useSearchParams`, and `useParamsEntries`, are snapshots read during setup.

**Solid** - `useRoute` and the first tuple element of `useParams` and `useSearchParams`
are live views: read `route.params.id`, `params.id`, or `query.page` in markup or another tracked scope.
Destructuring the value takes a snapshot at setup.
Solid also reuses the page component for same-route navigation (`/users/1` -> `/users/2`),
so read the property at render time even in a page.

**MDX** - nothing to do. A navigation re-renders the layouts it keeps,
and a hook returns the current route on every render.

**Svelte** - `useRoute`, and the first tuple element of `useParams` and `useSearchParams`,
are live views: read them in markup or in `$derived`, and they update when the route changes.
Destructuring the value takes a snapshot at init - fine in a page, stale in a layout:

```svelte
<script lang="ts">
import { useParams, useRoute } from "_/use";

const route = useRoute();
const [params] = useParams<"users/[id]">();
const { id } = params;   // a snapshot - stale after a navigation

const title = $derived(route.name === "index" ? "Home" : route.name);
</script>

<h1>{title}</h1>
```

`useParamsEntries` returns a snapshot.

## Validation

A layout has no page contract and does not validate or load data.
One layout can wrap multiple pages, each with its own `index.ts`,
so the getters of `useParams()` and `useSearchParams()` from `_/use` wont validate,
coerce, or rename anything in a layout.

They return the router's raw values.
`useLoaderData()` is page-only and has no value in a layout or error page.

In a layout, use `useRoute()` from `_/use` for raw route context -
every frontend engine provides it, with `route.name`, `route.params`,
`route.paramsEntries`, and `route.searchParams`.
The framework's native router hooks also remain available when preferred.

Raw params stay strings, query values are not coerced to `number` or `boolean`,
and `params` use the route's declared names.
A React splat is `params["*"]` only on the native React Router hook;
`useRoute().params` uses the declared name.

[Params](/frontend/validation/params#layouts) · [Query](/frontend/validation/query#layouts)

## Two Rules That Bite

**Hooks run during render, never at module scope.** A hook call in a module-level export runs on import,
before any component exists:

```mdx
export const [params] = useParams();   // ❌ runs on import, fails
export const P = () => useParams();    // ✅ runs during render
```

**Loaders never use hooks.** They run before the component tree exists
and live in `index.ts`, receiving their data through the loader context instead.

**On Svelte, read hooks during component initialisation.**
The Svelte hooks read Svelte context, so - like any `getContext()` call -
they are only valid at the top level of a `<script>` block.
Calling one inside an event handler or a callback that runs later will not work:

```svelte
<script lang="ts">
import { useParams } from "_/use";

const [params] = useParams<"users/[id]">();  // ✅ top level
const { id } = params;

function onClick() {
  const [p] = useParams<"users/[id]">();     // ❌ too late, no context
}
</script>
```
