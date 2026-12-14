---
title: Frontend Validation
description: >-
  Validate page route params and query before a page's loader runs - declare the contract
  in pages/**/index.ts, let KosmoJS derive the runtime schema, and render failures with a per-route error file.
head:
  - - meta
    - name: keywords
      content: >-
        frontend validation, page validation, params, query, defineRoute,
        runtime validation, ValidationError, error.tsx, error.vue, error.svelte, error.mdx
---

A page route can validate the values its router hands it:
the URL params and the search params.
The contract lives in `pages/**/index.ts`, next to the route declaration.

```ts [pages/users/[id]/index.ts]
import { defineRoute } from "_/pages";

export default defineRoute<
  "users/[id]",
  [number],
  { tab?: "profile" | "posts" }
>();
```

`page.tsx` (or `.vue`, `.svelte`, `.mdx`) renders the route.
It does not declare the contract - `index.ts` does.

## The three type arguments

| Argument | What it declares |
|---|---|
| route name | the path relative to `pages/`, without `index.ts` |
| params tuple | refinements for each URL param, in path order |
| query type | the URL search params shape, taken directly |

Params and query are validated before the page's loader runs and before it renders,
so an invalid page never starts its fetch.
A failure throws a [`ValidationError`](/backend/validation/error-handling#validationerror-properties)
with `target` set to `params` or `query`; the nearest [error file](/frontend/validation/errors) renders it.

## Reading the values in a page

`useParams()` and `useSearchParams()` from `_/use` are the unified readers.
They coerce the values the page loader already validated,
so `id` is a `number` and `tab` is the declared literal union -
the framework's own hooks still return raw router values.

:::tabs key:frontend variant:code
== React
```tsx
// pages/users/[id]/page.tsx
import { useParams, useSearchParams } from "_/use";

export default function UserPage() {
  const { id } = useParams<"users/[id]">();
  const { tab } = useSearchParams<"users/[id]">();

  return <h1>User {id} - {tab ?? "profile"}</h1>;
}
```

== Solid
```tsx
// pages/users/[id]/page.tsx
import { useParams, useSearchParams } from "_/use";

export default function UserPage() {
  const params = useParams<"users/[id]">();
  const query = useSearchParams<"users/[id]">();

  return <h1>User {params.id} - {query.tab ?? "profile"}</h1>;
}
```

In Solid, read `params.id` and `query.tab` at render time.
Destructuring at setup takes a one-time value, and Solid can reuse the page component for same-route navigation.

== Vue
```vue
<!-- pages/users/[id]/page.vue -->
<script setup lang="ts">
import { useParams, useSearchParams } from "_/use";

const { id } = useParams<"users/[id]">();
const { tab } = useSearchParams<"users/[id]">();
</script>

<template>
  <h1>User {{ id }} - {{ tab ?? "profile" }}</h1>
</template>
```

== Svelte
```svelte
<!-- pages/users/[id]/page.svelte -->
<script lang="ts">
  import { useParams, useSearchParams } from "_/use";

  const { id } = useParams<"users/[id]">();
  const { tab } = useSearchParams<"users/[id]">();
</script>

<h1>User {id} - {tab ?? "profile"}</h1>
```

== MDX
```mdx
{/* pages/users/[id]/page.mdx */}
import { useParams, useSearchParams } from "_/use";

export const UserPage = () => {
  const { id } = useParams();
  const { tab } = useSearchParams();

  return <h1>User {id} - {tab ?? "profile"}</h1>;
};

<UserPage />
```
:::

The route name is the type argument in React, Solid, Vue and Svelte: `useParams<"users/[id]">()`.
MDX has no TypeScript type arguments, so its page calls the hook untyped.
Every framework can still reach raw router values through its own hook.
[Details&nbsp;›](/frontend/hooks#useparams)

::: tip Layouts are different
A layout can wrap multiple pages, and those pages can declare different contracts.
Validating every wrapped page from the layout would be ambiguous, easy to get wrong, and hard to debug.
Validation therefore belongs to the page, which owns the `index.ts` contract.
A layout has no page schema, so the same hooks return the router's raw values.
:::

## On failure

Both targets fail before the page mounts, and both use the same error-file machinery:

```txt
/users/abc           -> ValidationError { target: "params" } -> error.tsx
/users/123?tab=x     -> ValidationError { target: "query"  } -> error.tsx
/users/123?tab=posts -> renders page.tsx with id = 123, tab = "posts"
```

In every framework the contract is checked before the page's data hook (`loader`/`preload`) runs,
so an invalid URL never starts its fetch.
The router does not commit the navigation until that validation step resolves,
so the page component is not created with rejected values.

A route without an ancestor `error.<ext>` propagates the failure to the framework's existing error path.
[Error&nbsp;files&nbsp;›](/frontend/validation/errors)

## Runtime workflow

Validation is async and always completes before the page component renders.

| Framework | Where page validation runs |
|---|---|
| React | route `loader` |
| Solid | route `preload` |
| Vue | router `beforeResolve` guard |
| Svelte | `createRouter().resolve` |
| MDX | `createRouter().resolve` |

Each step loads the page's validation schema, validates params/query,
and only then runs the page's own data hook (`loader` / `preload`).
Navigation does not commit for an invalid page,
so the page component is never created with rejected data.

`useParams()` / `useSearchParams()` are readers, not validators.
In a page they coerce the already-validated values;
in a layout they return the router's raw values.

> A layout can wrap multiple pages with different contracts,
so there is no single page contract for it to validate or coerce.

A `ValidationError` thrown in that step renders the nearest [error file](/frontend/validation/errors);
the same machinery handles `FetchError` and `HTTPError` from the page or layout loader.

Schema loading differs by environment:
- in the browser each page's schema is a per-route asset loaded on demand
- in the SSR bundle page schemas are imported statically

That keeps client startup lean and lets the server validate before render.

Values are coerced with the same rules as the backend before checking:

| Source | `number` | `boolean` |
|---|---|---|
| params | ✅ coerced | ❌ |
| query | ✅ coerced | ✅ coerced (`"true"` / `"false"`) |

Page validation is enabled by default for any folder with a frontend.
Set the folder's `validation` option to `false` to disable it.
With it off, `index.ts` still types the route, but no runtime schema is built.

## What pages do not validate

Body targets (`json`, `form`, `raw`), `headers`, `cookies` and `response` belong to the API contract.
The page's third type argument is always the query shape - there is no target object to put those keys in.
[Backend validation&nbsp;›](/backend/validation/intro)

## In this section

- [Params](/frontend/validation/params) - tuple refinements, optional and splat params.
- [Query](/frontend/validation/query) - the direct query shape and coercion.
- [Error Files](/frontend/validation/errors) - `error.<ext>`, `ValidationError` and `FetchError`.

Shared concepts live in the general validation section:
[VRefine](/validation/refine) · [Type names](/validation/type-names) · [Performance](/validation/performance).
