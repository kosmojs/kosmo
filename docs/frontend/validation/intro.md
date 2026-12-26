---
title: Frontend Validation
description: >-
    Validate page route params and query before the route's loader runs -
    declare the contract in pages/**/index.ts, let KosmoJS derive the runtime schema,
    and render operational failures with a per-route error file.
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

Params and query are validated before the route's loader runs and before the page renders,
so an invalid page never starts its fetch.

A failure throws a [`ValidationError`](/backend/validation/error-handling#validationerror-properties)
with `target` set to `params` or `query`;
the nearest [error&nbsp;file](/frontend/validation/errors) renders it.

The loader's context receives the validated, coerced values directly.
[Route loaders&nbsp;›](/frontend/data-loaders#loader-context)

## Reading the values

`useParams()` and `useSearchParams()` from `_/use` are the unified readers.
Each returns a `[getter, setter]` tuple: the getter coerces the values the route loader already validated,
so `id` is a `number` and `tab` is the declared literal union; the setter navigates to the same route
with updated params or query values. The framework's own hooks still return raw router values.

:::tabs key:frontend variant:code
== React
```tsx
// pages/users/[id]/page.tsx
import { useParams, useSearchParams } from "_/use";

export default function UserPage() {
  const [params] = useParams<"users/[id]">();
  const [query] = useSearchParams<"users/[id]">();

  return <h1>User {params.id} - {query.tab ?? "profile"}</h1>;
}
```

== Solid
```tsx
// pages/users/[id]/page.tsx
import { useParams, useSearchParams } from "_/use";

export default function UserPage() {
  const [params] = useParams<"users/[id]">();
  const [query] = useSearchParams<"users/[id]">();

  return <h1>User {params.id} - {query.tab ?? "profile"}</h1>;
}
```

In Solid, read `params.id` and `query.tab` at render time.
Destructure the tuple (`const [params] = ...`) but not its value (`const { id } = params`) -
the getter is reactive, while destructuring the value takes a one-time snapshot,
and Solid can reuse the page component for same-route navigation.

== Vue
```vue
<!-- pages/users/[id]/page.vue -->
<script setup lang="ts">
import { useParams, useSearchParams } from "_/use";

const [params] = useParams<"users/[id]">();
const [query] = useSearchParams<"users/[id]">();
</script>

<template>
  <h1>User {{ params.id }} - {{ query.tab ?? "profile" }}</h1>
</template>
```

== Svelte
```svelte
<!-- pages/users/[id]/page.svelte -->
<script lang="ts">
  import { useParams, useSearchParams } from "_/use";

  const [params] = useParams<"users/[id]">();
  const [query] = useSearchParams<"users/[id]">();
</script>

<h1>User {params.id} - {query.tab ?? "profile"}</h1>
```

== MDX
```mdx
{/* pages/users/[id]/page.mdx */}
import { useParams, useSearchParams } from "_/use";

export const UserPage = () => {
  const [params] = useParams();
  const [query] = useSearchParams();

  return <h1>User {params.id} - {query.tab ?? "profile"}</h1>;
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
Validation therefore belongs to the page, which owns the contract.

A layout has no page schema, so the same hooks return the router's raw values;
wiring the framework's native hooks in a layout is an intentional escape hatch,
not part of validation.
:::

## On failure

Both targets fail before the page mounts, and both use the same error-file machinery:

```txt
/users/abc           -> ValidationError { target: "params" } -> error.tsx
/users/123?tab=x     -> ValidationError { target: "query"  } -> error.tsx
/users/123?tab=posts -> renders page.tsx with id = 123, tab = "posts"
```

In every framework the contract is checked before the route's loader runs,
so an invalid URL never starts its fetch.
The router does not commit the navigation until that validation step resolves,
so the page component is not created with rejected values.

Without a nearer error file, the root `pages/error.*` renders the failure.
[Error&nbsp;files&nbsp;›](/frontend/validation/errors)

## Runtime workflow

Validation is async and always completes before the page component renders.

| Framework | Where page validation runs |
|---|---|
| React | route loader wrapper |
| Solid | route preload wrapper |
| Vue | router `beforeResolve` guard |
| Svelte | `createRouter().resolve` |
| MDX | `createRouter().resolve` |

Each step loads the page's assets module (validation schema and optional loader), validates params/query,
and only then runs the route's loader (`load` in `index.ts`) with the validated context.

Navigation does not commit for an invalid page,
so the page component is never created with rejected data and the loader never runs.

The getters of `useParams()` / `useSearchParams()` are readers, not validators.
In a page they coerce the already-validated values;
in a layout they return the router's raw values.

> A layout can wrap multiple pages with different contracts,
so there is no single page contract for it to validate or coerce.

A `ValidationError` thrown in that step renders the nearest [error file](/frontend/validation/errors);
the same machinery handles `FetchError` and `HTTPError` thrown by the route loader.

Schema and loader loading differ by environment:
- in the browser each page's schema and optional loader are a per-route assets module loaded on demand
- in the SSR bundle those assets modules are imported statically

That keeps client startup lean and lets the server validate before render.

Values are coerced with the same rules as the backend before checking:

| Source | `number` | `boolean` |
|---|---|---|
| params | ✅ coerced | ❌ |
| query | ✅ coerced | ✅ coerced (`"true"` / `"false"`) |

Validation is enabled by default for any folder with a frontend.
Set [validation: false](/essentials/config#validation) to disable it.
With it off, `index.ts` still types the route, but no runtime schema is built.

<!-- @include: ../../parts/validation/csp-headers.md -->
