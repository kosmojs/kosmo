---
title: Data Loaders
description: >-
    Loaders are part of a page route's contract in index.ts -
    defineRoute's load option names an API route or provides a function,
    and every frontend engine provides useLoaderData from _/use to read it in the page.
head:
  - - meta
    - name: keywords
      content: >-
        route loader, defineRoute, load option, useLoaderData, data loading, preloading,
        SSR data, loaders in index.ts, route-name loader, solid suspense, cancellation signal
---

A loader is part of the **route contract**. Every page route has an `index.ts` -
the route contract - and its sibling `page.*` renders it.

The loader lives in `index.ts`, alongside the route's params and query schema,
and is declared with `defineRoute`'s `load` option.

The same file shape and the same loader exist in every frontend folder -
React, Solid, Vue, Svelte and MDX alike. Page and layout files stay UI only.

## API route loaders

Most loaders fetch a single GET endpoint that mirrors the page. Name that API route in `load`:

```ts
// pages/users/data/index.ts
import { defineRoute } from "_/pages";

export default defineRoute<"users/data">({
  load: "users/data",
});
```

KosmoJS wires the page to the named API route's GET client for you:

- validated page params are mapped positionally into the API route's params
- the validated page query and optional `signal` are forwarded to the GET call
- the loader result type comes from `ResponseT["users/data"]["GET"]`

There is no fetch client import or wrapper function to write.

The route name is filtered at compile time. `load: "..."` only accepts an API route that:

- exists and exposes a `GET` method
- has params in the same positions and with the same types as the page's params tuple

Query compatibility is not part of the type check:
the validated page query is still forwarded to the GET client,
and the API route's own query schema validates it at runtime.

A stale route name, a params type mismatch or a missing GET method is a type error on `load`.

If the API handler declares no `response` type, the loaded data type falls back to `unknown` -
<span class="text-nowrap">[declare a response](/backend/validation/response)</span> to type it end to end.

## Function loaders

When the page needs custom logic - combining requests, prefetching into another cache,
transforming data - pass a function instead.
Annotate its return type; KosmoJS reads the annotation to type the page.

```ts
// pages/users/[id]/index.ts
import { defineRoute } from "_/pages";
import fetchClients from "_/fetch";
import type { User } from "@/types";

const { GET } = fetchClients["users/[id]"];

export default defineRoute<"users/[id]", [number]>({
  async load({ params }): Promise<User> {
    return GET([params.id]);
  },
});
```

The annotation may describe a direct value or a `Promise`.
Without an explicit annotation, the loaded data type falls back to `unknown`.

## Reading loader data

The sibling `page.*` reads the loader result:

:::tabs key:frontend variant:code
== React
```tsx
// pages/users/data/page.tsx
import { useLoaderData } from "_/use";

export default function Page() {
  const data = useLoaderData<"users/data">();
  return <UserList users={data.users} />;
}
```

== Solid
```tsx
// pages/users/data/page.tsx
import { Loading } from "solid-js";
import { useLoaderData } from "_/use";

export default function Page() {
  // Solid's hook returns a reactive accessor
  const data = useLoaderData<"users/data">();
  return (
    <Loading fallback={<Spinner />}>
      <UserList users={data()?.users} />
    </Loading>
  );
}
```

== Vue
```vue
<!-- pages/users/data/page.vue -->
<script setup lang="ts">
import { useLoaderData } from "_/use";

const data = useLoaderData<"users/data">();
</script>

<template>
  <div>
    <UserList v-if="data" :users="data.users" />
  </div>
</template>
```

== Svelte
```svelte
<!-- pages/users/data/page.svelte -->
<script lang="ts">
import { useLoaderData } from "_/use";

const data = useLoaderData<"users/data">();
</script>

{#if data}
  <UserList users={data.users} />
{/if}
```

== MDX
```mdx
{/* pages/users/data/page.mdx */}
import { useLoaderData } from "_/use";

export const Users = () => {
  const data = useLoaderData();
  return <UserList users={data.users} />;
};

# Users

<Users />
```
:::

Every frontend engine provides `useLoaderData` from `_/use`.
In React, Vue, Svelte and MDX it returns the typed loader result directly;
in Solid it returns a reactive accessor.

::: tip No `useLoaderData` in layouts
Layouts and error pages are UI-only and have no route loader data to read;
calling the hook there returns nothing usable and should be avoided.
[Details&nbsp;›](#layouts-and-error-pages-are-ui-only)
:::

## Loader context

Function loaders receive validated, coerced request data from the route contract.
Route-name loaders forward that same validated data to the API route's GET client.

```ts
// pages/users/[id]/index.ts
import { defineRoute } from "_/pages";
import fetchClients from "_/fetch";
import type { User } from "@/types";

const { GET } = fetchClients["users/[id]"];

export default defineRoute<"users/[id]", [number], {
  tab?: "profile" | "posts";
}>({
  async load({ params, query, signal }): Promise<User> {
    // params and query are validated (and coerced) by contract above
    return GET([params.id], { query }, { signal });
  },
});
```

| Context | What it is |
|---|---|
| `params` | the route's validated and coerced params, typed from the params tuple |
| `query` | the route's validated and coerced search params, typed from the query shape |
| `signal` | optional `AbortSignal` when the framework's router exposes one to loaders; `undefined` otherwise - see [Cancelled navigations](#cancelled-navigations) |

Validation always runs **before** the loader, so an invalid URL never starts the loader's fetch.

Both validation and loaders run on the server and in the browser.

## Typed loader data

KosmoJS records the loader's resolved value type in `LoaderDataMap` under the route name:

```ts
useLoaderData<"users/[id]">(): LoaderDataMap["users/[id]"]
```

The type comes from the loader declaration:

- **API route loader** - `ResponseT[apiRoute]["GET"]` for the named API route.
- **Function loader** - the function's explicit return annotation,
with `Promise<T>` unwrapped to `T` for `useLoaderData`.

```ts
// Typed from the API route's GET response
export default defineRoute<"users/[id]", [number]>({
  load: "users/[id]",
});
```

```ts
// Typed from the function's return annotation
export default defineRoute<"users/data">({
  async load(): Promise<UserData> {
    return GET();
  },
});
```

Type arguments are positional: when declaring a query type for a route with no params,
supply `[]` in the params slot.

::: details Why the loader lives in index.ts

Keeping the loader in `index.ts` alongside the schema:

- gives every frontend engine one definition and one consumption hook;
- lets the loader read validated, typed params and query;
- keeps `page.*` and `layout.*` component-only, so React Fast Refresh works;
- makes `index.ts` the route on the frontend as it already is on the backend.
:::

## Layouts and error pages are UI-only

Layouts and error pages do not define or consume loaders. They are UI layers with no
schema and no loader of their own; **`useLoaderData()` is for page components only.**

### Layouts stay mounted across param/query changes - never give them loader data

A layout is a stable shell across navigation within its subtree.
Params/query changes re-run the page's validation and loader and swap the page,
but the layout stays mounted.

Giving a layout loader data would force it to re-render and refetch on every param/query change -
wrong by design.

`useLoaderData()` in a layout or error page returns nothing usable and should not be relied on.
Error files receive raw `params` and `query` props instead, not page loader data.

If a layout intentionally needs live route values,
wire the framework's native `useParams` / location hooks directly -
an explicit escape hatch, not the loader model.

::: tip Keep layouts lean and stable
If some part of a layout should render based on a param,
move that part into the page.
:::

If a layout genuinely needs data, it can call a fetch client directly,
but that is an anti-pattern: keep data loading in each page route's `index.ts` loader
and keep layouts presentational.

Shared data for multiple pages belongs in each page's loader (or a shared module/state layer),
not in the layout.

[Details&nbsp;›](/frontend/layouts#data-loading-in-layouts)

## Solid and Loading

Solid's `useLoaderData` returns a Solid **accessor** - read it as `data()` in markup
or a tracked scope. Reading it suspends while the route loader resolves,
so a data-reading component needs a `<Loading>` boundary above it. Loader failures
propagate to the nearest `<Errored>` boundary.

KosmoJS does not ship an app-wide `<Loading>` boundary - scope it to the data component
or a sensible subtree yourself:

```tsx
// SolidJS
import { Loading } from "solid-js";
import { useLoaderData } from "_/use";

export default function Page() {
  const data = useLoaderData<"users/data">();
  return (
    <Loading fallback={<Spinner />}>
      <UserList users={data()?.users} />
    </Loading>
  );
}
```

The same holds for React, Vue, Svelte and MDX: their loaders resolve before render,
so they need no boundary unless you reach for something like `React.lazy`
or an async Vue `<script setup>`.

Wrapping the entire app in one boundary does work if you accept the tradeoff -
it is your call, not a default KosmoJS makes for you.

## Cancelled navigations

KosmoJS stays close to each router's native behavior and does not invent a navigation signal.
Where the router exposes an abort signal to loaders, the loader receives it as an optional `signal`.

API route loaders forward `signal` to the GET client automatically.
Function loaders receive it in their context - pass it to the fetch client
so a superseded navigation's request is cancelled too:

```ts
import fetchClients from "_/fetch";
import type { User } from "@/types";

const { GET } = fetchClients["users/[id]"];

export default defineRoute<"users/[id]", [number], {
  tab?: "profile" | "posts";
}>({
  async load({ params, query, signal }): Promise<User> {
    return GET([params.id], { query }, { signal });
  },
});
```

Nothing breaks without it: a superseded navigation never renders, whatever its loader returns -
the signal only saves the request.

It is undefined on the server and on the first client render, where there is nothing to supersede.
It is also undefined in frameworks whose router does not expose an abort signal to loaders.

Where `signal` comes from:

- **Svelte and MDX** - wired from the navigation scope's `AbortSignal`
when `clientRouter()` calls the derived router before any await, as the seeded `router.ts` does.
[Details&nbsp;›](/frontend/application#clientrouter-before-any-await)
- **React** - React Router provides its native `request.signal`; it is the loader context's `signal`.
- **SolidJS and Vue** - their native routers do not expose an `AbortSignal` to loaders, so `signal` is `undefined`.
They handle superseded navigations through their own router transitions;
in-flight requests run to completion unless your application cancels them.

## Loader results are SSR-aware

API route loaders call the fetch client for you, and function loaders can call it directly.
During SSR that call dispatches to the API in-process,
and the result is serialized into the page so hydration does not repeat it.
[Details&nbsp;›](/fetch/isomorphic-clients)

A loader failure - a `FetchError`, `HTTPError` or `ValidationError` - is an operational error
and renders the nearest [error&nbsp;file](/frontend/validation/errors).
A rendering bug is still handled by the layout's [error&nbsp;boundary](/frontend/error-boundaries).
