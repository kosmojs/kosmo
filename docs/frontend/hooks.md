---
title: The _/use Hooks
description: >-
    Reference for the derived _/use module - useLoaderData, useParams, useRoute,
    useParamsEntries, useSearchParams, useFrontmatter and navigate - and which frameworks provide it.
head:
  - - meta
    - name: keywords
      content: >-
        _/use, useLoaderData, useParams, useRoute, useSearchParams, useFrontmatter,
        useParamsEntries, navigate, vue hooks, svelte hooks, mdx hooks, kosmojs hooks
---

`_/use` is a small derived module holding the hooks a page needs. Every frontend folder gets one.

The unified `useParams` and `useSearchParams` hooks are available for all frameworks
and return coerced values from the page's `index.ts` contract when used in a page;
the page loader has already [validated](/frontend/validation/intro) them.

::: tip Except for layouts
A layout can wrap multiple pages with different contracts, so it has no single contract to validate or coerce.
In a layout, the same hooks return the router's raw values.
:::

Each framework's own router hooks remain available when raw values are wanted.

## What each framework provides

| | React | SolidJS | Vue | Svelte | MDX |
|---|:---:|:---:|:---:|:---:|:---:|
| `_/use` exists | ✅ | ✅ | ✅ | ✅ | ✅ |
| `useParams` | ✅ | ✅ | ✅ | ✅ | ✅ |
| `useSearchParams` | ✅ | ✅ | ✅ | ✅ | ✅ |
| `useLoaderData` | – | – | ✅ | ✅ | ✅ |
| `useRoute` | – | – | – | ✅ | ✅ |
| `useParamsEntries` | – | – | – | ✅ | ✅ |
| `useFrontmatter` | – | – | – | – | ✅ |
| `usePageError` | – | – | – | – | ✅ |
| `navigate` | – | – | – | ✅ | ✅ |

Raw router access is still one import away:

| Need | React | SolidJS | Vue |
|---|---|---|---|
| loader data | `useLoaderData` from `react-router` | `createAsync` from `@solidjs/router` | `useLoaderData` from `_/use` |
| raw route params | `useParams` from `react-router` | `useParams` from `@solidjs/router` | `useRoute().params` |
| raw search params | `useSearchParams` from `react-router` | `useSearchParams` from `@solidjs/router` | `useRoute().query` |

## `useParams`

```ts
useParams<RouteName>(): ParamsMap[RouteName]
```

The hook reads the page's `index.ts` params contract and coerces the values the page loader already validated -
so `[number]` comes back as `number`, not `"123"`.

Splat params are normalized as well: a `{...path}` route exposes the value under the declared name
(`params.path`) as an array of segments, not the router's slash-joined string.

::: tip Not in layouts
In a layout there is no page schema: the hook returns the router's raw values.
That also skips splat normalization - in React, a layout keeps React Router's native `params["*"]`.
:::

```tsx
import { useParams } from "_/use";

const params = useParams<"users/[id]">();
// read params.id during render
```

The route name indexes the generated `ParamsMap`; its params type, refinements included,
is the return type:

```svelte
<script lang="ts">
import { useParams } from "_/use";

const { slug } = useParams<"blog/[slug]">();
</script>
```

In Solid, read the property at render time (`params.id`).
Destructuring at setup takes a one-time snapshot,
and Solid can reuse the page component for same-route navigation.

MDX has no TypeScript type arguments, so an MDX page calls `useParams()` untyped.

The framework's native hook still returns the router's raw values.
[Details&nbsp;›](/frontend/validation/params)

## `useSearchParams`

```ts
useSearchParams<RouteName>(): QueryMap[RouteName]
```

Returns the current query as coerced values from the page's query type -
`number` and `boolean` keys are converted, and undeclared keys pass through because the query object is open.

The page loader has already validated the query; the hook only coerces it.

> In a layout, as with `useParams`, values are the router's raw values, not validated, not coerced.

```tsx
import { useSearchParams } from "_/use";

const query = useSearchParams<"users">();
// read query.page during render
```

The route name indexes the generated `QueryMap`. MDX calls it without a type argument.

The framework's native search-param hook still returns raw router values.
[Query&nbsp;validation&nbsp;›](/frontend/validation/query)

## `useLoaderData`

```ts
useLoaderData<T>(key?: string): T | undefined
```

Reads the result of the page's `loader` export, resolved before render.

:::tabs key:frontend variant:code
== Vue
```vue
<!-- Vue: pages/users/[id]/page.vue -->
<script setup lang="ts">
import { useLoaderData } from "_/use";
import type { ResponseT } from "_/fetch";

const user = useLoaderData<ResponseT["users/[id]"]["GET"]>();
</script>
```

== Svelte
```svelte
<!-- Svelte: pages/users/[id]/page.svelte -->
<script lang="ts">
import { useLoaderData } from "_/use";
import type { ResponseT } from "_/fetch";

const user = useLoaderData<ResponseT["users/[id]"]["GET"]>();
</script>
```

== MDX
```mdx
{/* MDX: pages/users/[id]/page.mdx */}
import { useLoaderData } from "_/use";

export const Profile = () => {
  // .mdx is not TypeScript - no type argument, the result is untyped
  const user = useLoaderData();
  return <p>{user?.name}</p>;
};

<Profile />
```
:::

`useLoaderData` exists only where `_/use` does - Vue, Svelte and MDX.
React reads loader data through `useLoaderData` from `react-router`, and
SolidJS through `createAsync` from `@solidjs/router`.

Two things to keep in mind:

- **It returns `T | undefined`.** The loader resolves before render in the normal case,
but the type is honest about routes that declare no loader.
Annotate the read and handle the empty case (`v-if="user"`, `{#if user}`) rather than asserting.
- **In a layout, pass the key.** Vue, Svelte and MDX share one per-route store keyed by route name,
and the hook cannot tell which layout it is running in.
A page passes nothing; a layout passes its path-qualified name:

```ts
const data = useLoaderData("dashboard/layout");   // pages/dashboard/layout.*
```

[Details&nbsp;›](/frontend/layouts#data-loading-in-layouts)

## `useRoute`

Returns the whole route context in one object - `name`, `params`, `paramsEntries`,
`searchParams`, `loaderData`, and on MDX also `frontmatter`.
Useful in a shared component (a breadcrumb, a title bar) that needs to know where it is without being handed props:

```tsx
import { useRoute } from "_/use";

export default function Breadcrumb() {
  const { name, params } = useRoute();
  // ...
}
```

## `useParamsEntries`

Returns `[keys, values]` - both arrays in the order the route declares its parameters,
which is exactly the order a fetch client expects:

```ts
const [keys, values] = useParamsEntries<"users/[id]/posts/[postId]">();
await fetchClients["users/[id]/posts/[postId]"].GET(values);
```

In MDX, call `useParamsEntries()` without the type argument -
the returned order is still correct, it is just untyped.

Prefer this over rebuilding an array from `useParams()`.
Object key order is insertion order in practice, but it is not tied to how the route declares its parameters -
`useParamsEntries` is correct by construction.
[Details&nbsp;›](/frontend/mdx#loaders-with-route-parameters)

## `usePageError`

```ts
usePageError(): PageErrorProps | undefined
```

MDX only. Reads the error that made the nearest [`error.mdx`](/frontend/validation/errors)
render: `{ error, reset, params, query }`. Undefined outside an error render.

## `useFrontmatter`

MDX only. Reads the current page's YAML frontmatter,
for dynamic head content or conditional rendering in a layout:

```mdx [MDX]
import { useFrontmatter } from "_/use";

export const Header = () => {
  const { title } = useFrontmatter();
  return title ? <h1>{title}</h1> : null;
};
```

[Details&nbsp;›](/frontend/mdx#frontmatter-head-injection)

## `navigate`

Svelte and MDX only. Navigates to a route by the same tuple `Link` takes,
and resolves once the destination is rendered:

```ts
navigate(
  to: LinkProps,
  opt?: { query?: Record<string, unknown>; replace?: boolean },
): Promise<void>
```

Not a hook - call it from an event handler, an effect, or after an await.
[Details&nbsp;›](/frontend/link-navigation#navigating-from-code)

## Hooks in a Layout

A client-side navigation keeps shared layouts mounted, so a layout must read the route in a way that follows it.
Whether the page itself is recreated depends on the framework and the route.
[Details&nbsp;›](/frontend/link-navigation#client-side-navigation)

**Solid** - `useParams` and `useSearchParams` return live views:
read `params.id` or `query.page` in markup or another tracked scope.
Destructuring takes a snapshot at setup.
Solid also reuses the page component for same-route navigation (`/users/1` -> `/users/2`),
so read the property at render time even in a page.

**MDX** - nothing to do. A navigation re-renders the layouts it keeps,
and a hook returns the current route on every render.

**Svelte** - `useRoute`, `useParams` and `useSearchParams` return live views:
read in markup or in `$derived`, they update when the route changes.
Destructuring takes a snapshot at init - fine in a page, stale in a layout:

```svelte
<script lang="ts">
import { useRoute } from "_/use";

const route = useRoute();
const { name } = useRoute();   // a snapshot - stale after a navigation

const title = $derived(route.name === "index" ? "Home" : route.name);
const data = $derived(route.loaderData["dashboard/layout"]);
</script>

<h1>{title}</h1>
```

`useLoaderData` and `useParamsEntries` return snapshots.
In a layout, read loader data through `useRoute().loaderData` as above -
layout loaders run again on every navigation.

### Validation

A layout has no page contract.
One layout can wrap multiple pages, each with its own `index.ts`,
so `useParams()` and `useSearchParams()` from `_/use` wont validate, coerce, or rename anything in a layout.
They return the router's raw values.

Prefer the router's native hooks in a layout:

- **React** - `useParams()` / `useSearchParams()` from `react-router`
- **Solid** - `useParams()` / `useSearchParams()` from `@solidjs/router`
- **Vue, Svelte, MDX** - `useRoute().params` / `useRoute().query`

Raw params stay strings, query values are not coerced to `number` or `boolean`,
and a React splat appears as `params["*"]`, not the declared name a page sees.

[Params](/frontend/validation/params#layouts) · [Query](/frontend/validation/query#layouts)

## Two Rules That Bite

**Hooks run during render, never at module scope.** A hook call in a module-level export runs on import,
before any component exists:

```mdx
export const params = useParams();   // ❌ runs on import, fails
export const P = () => useParams();  // ✅ runs during render
```

This is also why a `loader` cannot use hooks - it runs before the component tree exists.
It receives the resolved route object as its argument instead.
[Details&nbsp;›](/frontend/mdx#loaders-with-route-parameters)

**On Svelte, read them during component initialisation.** The Svelte hooks read Svelte context,
so - like any `getContext()` call - they are only valid at the top level of a `<script>` block.
Calling one inside an event handler or a callback that runs later will not work:

```svelte
<script lang="ts">
import { useParams } from "_/use";

const { id } = useParams<"users/[id]">();   // ✅ top level

function onClick() {
  const p = useParams<"users/[id]">();      // ❌ too late, no context
}
</script>
```
