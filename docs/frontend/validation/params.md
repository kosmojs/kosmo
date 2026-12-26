---
title: Page Params
description: >-
  Refine page route params with the second defineRoute type argument - required,
  optional and splat params, numeric coercion, and the inline tuple rule.
head:
  - - meta
    - name: keywords
      content: >-
        page params, route params, params validation, defineRoute tuple,
        optional param, splat param, numeric params, frontend validation
---

The second type argument to a page's `defineRoute` is a tuple.
Each position refines the corresponding URL param, in path order.

```ts [pages/users/[id]/index.ts]
import { defineRoute } from "_/pages";

export default defineRoute<"users/[id]", [
  VRefine<number, { minimum: 1, multipleOf: 1 }>
]>();
```

`pages/users/[id]/page.tsx` renders the page.
A request to `/users/abc` throws a `ValidationError` before the route's loader runs
and before that component mounts; the nearest [error file](/frontend/validation/errors) renders it.

## Numeric coercion

URL params arrive as strings. A param typed as `number` is coerced before validation -
`"123"` becomes `123`; `"abc"` stays a string and fails the number check.

```ts
export default defineRoute<"orders/[orderId]", [number]>();
```

`number` still allows decimals. For an integer, add `multipleOf: 1`:

```ts
export default defineRoute<"orders/[orderId]", [
  VRefine<number, { minimum: 1, multipleOf: 1 }>
]>();
```

## Multiple params

Positions map to params in path order. Refinements are positional, not name-based -
renaming `[id]` to `[userId]` changes nothing here.

```ts [pages/users/[id]/[view]/index.ts]
export default defineRoute<"users/[id]/[view]", [
  VRefine<number, { minimum: 1, multipleOf: 1 }>,  // id
  "profile" | "settings" | "data",                 // view
]>();
```

Positions are optional, but to refine the second param you must supply the first.

## Optional and splat params

`{id}` is optional, and `{...path}` is a splat.
The tuple refines the value the router produces:

```ts [pages/blog/{category}/index.ts]
export default defineRoute<"blog/{category}", [
  "news" | "guides" | "releases"
]>();
```

```ts [pages/files/{...path}/index.ts]
export default defineRoute<"files/{...path}", [
  string
]>();
```

Refinements for a splat describe the **element** type, not the array.
The array wrapping is done automatically, so do not write array notation in the tuple:

```ts [pages/docs/versions/{...numbers}/index.ts]
// ❌ WRONG: the tuple position describes an array of arrays
export default defineRoute<"docs/versions/{...numbers}", [
  Array<number>
]>();

// ❌ WRONG: same mistake with shorthand
export default defineRoute<"docs/versions/{...numbers}", [
  number[]
]>();

// ✅ provide the segment type only
export default defineRoute<"docs/versions/{...numbers}", [
  number
]>();
```

Splat values arrive as an array of segments.
Numeric splat elements are coerced when the refinement types them as numbers.
A splat that is its own segment must be the last segment;
a splat inside a mixed segment can be followed by a suffix or later segments.

## Keep the tuple inline

The wrapping `[]` must be written literally in the type arguments.
Aliases *inside* the tuple are fine; an alias for the tuple itself is not.

```ts
// ✅
type UserID = VRefine<number, { minimum: 1, multipleOf: 1 }>;
export default defineRoute<"users/[id]", [UserID]>();

// ❌ the brackets are hidden
type Params = [UserID];
export default defineRoute<"users/[id]", Params>();
```

The second form typechecks, but the schema is not derived
and the route's validation does not run as declared.
This is the same structural rule the backend applies.
[VRefine and the bracket rule&nbsp;›](/validation/refine#keep-the-wrapping-brackets-literal)

## Reading the values

Every frontend engine provides `useParams()` from `_/use` to read validated params.
It returns `[params, setParams]`: the getter returns coerced values from the page's contract -
a `[number]` param comes back as a number - and the setter navigates to the same route
with updated params, using the framework's router.

```tsx
import { useParams } from "_/use";

const [params, setParams] = useParams<"users/[id]">();
// read params.id during render
// setParams({ id: 2 }) navigates to the same route with the new id
```

Splat params are normalized in a page: a `{...path}` route exposes the value under the declared name
(`params.path`) as an array of segments, not the router's slash-joined string.

```tsx
// pages/docs/{...path}/page.tsx
import { useParams } from "_/use";

const [params] = useParams<"docs/{...path}">();
// /docs/guides/deployment -> params.path = ["guides", "deployment"]
```

### Layouts

A layout can wrap multiple pages with different contracts,
so there is no single page contract to validate or coerce at the layout level.
`useParams()` from `_/use` would only pass raw router values through, which hides that fact.

Use the unified `useRoute()` hook from `_/use` in a layout instead -
every frontend engine provides it, and it returns raw route context:
`useRoute().params` and `useRoute().paramsEntries`.

Those are raw router values: strings are not coerced to numbers.
`useRoute().params` uses the route's declared names, including splat names like `params.path`.

The framework's native router hooks also remain available -
React Router's native `useParams()` exposes a splat under `params["*"]`.
[Details&nbsp;›](/frontend/hooks#useparams)
