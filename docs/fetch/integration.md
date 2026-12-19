---
title: Integration
description: >-
    Integrate KosmoJS fetch clients with route loaders in index.ts and useLoaderData
    from _/use across React, SolidJS, Vue, Svelte and MDX, or call them directly in
    components, events and TanStack Query.
head:
  - - meta
    - name: keywords
      content: >-
        solidjs integration, react hooks, createAsync, preload, useLoaderData,
        fetch client integration, vue loader, svelte loader, mdx loader, typescript hooks,
        isomorphic fetch, ssr hydration, in-process fetch, suspense boundary, error boundary
---

Fetch clients return standard promises, so they work wherever async code runs:
in a route loader, on user interaction, when submitting a form, in an effect,
or inside TanStack Query.

The same typed client can be wired into every place your app fetches data,
working the same way on both the client and the server.

## Route loader integration

Route-name loaders are the easiest option:
a string `load` wires the matching API route's GET fetch client under the hood,
forwarding validated params, query and `signal` automatically.

When you need custom loader logic - multiple requests, transformations,
or anything beyond a single GET call - pass a function to `load` and call the fetch client yourself:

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

The function receives the route's validated `params`, `query` and optional `signal`.
Annotate its return type so `useLoaderData` stays typed.

The page then reads the typed result:

:::tabs key:frontend variant:code
== React
```tsx
// pages/users/[id]/page.tsx
import { useLoaderData } from "_/use";

export default function UserProfile() {
  const user = useLoaderData<"users/[id]">();
  return <div>{user.name}</div>;
}
```

== Solid
```tsx
// pages/users/[id]/page.tsx
import { Suspense } from "solid-js";
import { useLoaderData } from "_/use";

export default function UserProfile() {
  // Solid's hook returns a reactive accessor
  const user = useLoaderData<"users/[id]">();
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <div>{user()?.name}</div>
    </Suspense>
  );
}
```

== Vue
```vue
<!-- pages/users/[id]/page.vue -->
<script setup lang="ts">
import { useLoaderData } from "_/use";

const user = useLoaderData<"users/[id]">();
</script>

<template>
  <div>{{ user.name }}</div>
</template>
```

== Svelte
```svelte
<!-- pages/users/[id]/page.svelte -->
<script lang="ts">
import { useLoaderData } from "_/use";

const user = useLoaderData<"users/[id]">();
</script>

<div>{user.name}</div>
```

== MDX
```mdx
{/* pages/users/[id]/page.mdx */}
import { useLoaderData } from "_/use";

export const User = () => {
  const user = useLoaderData();
  return <div>{user.name}</div>;
};

<User />
```
:::

Types flow from the API route through the loader into the page automatically.
The loader is defined once in `index.ts` and read with `useLoaderData` from `_/use` in every framework;
page components hold only UI.

## Fetching outside loaders

Fetch clients are ordinary promise-returning functions, so mutations,
interactive fetches, effects and TanStack Query use the same client directly:

```ts
const { POST } = fetchClients["contact"];

const submit = async (payload: ContactPayload) => {
  await POST([], { json: payload });
};
```

```ts
const { data, isPending } = useQuery({
  queryKey: ["users", id],
  queryFn: () => GET([id]),
});
```

[TanStack Query integration&nbsp;›](/frontend/tanstack-query)

## These integrations work under SSR too

The client returns standard promises, so nothing above changes when the page is server-rendered.
Loaders run during the SSR render, take the in-process path,
and their results are serialized into the page and reused on hydration instead of being fetched again.

A fetch in `useEffect` / `onMounted` does not run during SSR -
it fetches in the browser after hydration, like a plain CSR app.

[Isomorphic clients&nbsp;›](/fetch/isomorphic-clients)

## Suspense Is Your Responsibility

Solid's `useLoaderData` wraps `createAsync` internally, which suspends:
it reports its pending state to the nearest `<Suspense>` boundary
and propagates errors to the nearest `<ErrorBoundary>`.

KosmoJS does not provide either for you - the seeded `App` boilerplate renders its children directly,
deliberately not wrapping the app in `<Suspense>`, because one app-wide boundary is an anti-pattern:
any pending fetch anywhere collapses the whole page to a single fallback
and unrelated async work shares one loading state.

Scope the boundary to the data component or a sensible subtree yourself:

```tsx [SolidJS]
import { Suspense } from "solid-js";
import { useLoaderData } from "_/use";

export default function UserProfile() {
  const user = useLoaderData<"users/[id]">();

  return (
    <Suspense fallback={<div>Loading...</div>}>
      <div>{user()?.name}</div>
    </Suspense>
  );
}
```

React's loader and `useLoaderData` resolve before render and do not suspend,
so it needs no boundary unless you reach for `React.lazy` or a promise-throwing `use()`.

The same holds for Vue, Svelte, and MDX loaders - they resolve before render,
so only Solid needs a boundary in the common case.

Wrapping the whole app in one boundary does work if you accept the tradeoff -
it is your call, not a default KosmoJS makes for you.

See [Data&nbsp;Loaders](/frontend/data-loaders#solidjs-and-suspense) for the full breakdown.
