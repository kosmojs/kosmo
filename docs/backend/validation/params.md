---
title: Parameter Validation
description: Validate route parameters at runtime with type refinements using defineRoute type arguments.
    Convert string URL parameters to validated numbers, integers, or constrained values with VRefine.
head:
  - - meta
    - name: keywords
      content: parameter validation, route parameters, type refinement, url validation,
        numeric validation, VRefine, typed parameters, runtime param validation
---

Route parameters are extracted from the URL path as strings - that's just how URLs work.
But you often need more than a string: a numeric ID, a positive integer, a value from a fixed set or of a specific pattern, uuid, date, etc.

KosmoJS lets you express these requirements directly in the type system.
Page routes use the same tuple syntax, but read values through their router hooks;
see [frontend params](/frontend/validation/params).

## Params Refinements

Pass a tuple as the second type argument to `defineRoute`.
Each position refines the corresponding parameter in route order.

For a route at `api/users/[id]/index.ts`:

```ts [api/users/[id]/index.ts]
import { defineRoute } from "_/api";

export default defineRoute<"users/[id]", [
  number // [!code hl]
]>(({ GET }) => [
  GET(async (ctx) => {
    const { id } = ctx.validated.params; // typed as number // [!code hl]
  }),
]);
```

A request to `/api/users/abc` is rejected with a 400 before your handler runs.

::: tip Numeric params are coerced for you
A URL param arrives as a string, but when you type it as `number`,
KosmoJS coerces it before validation - `"123"` becomes `123`.

A non-numeric value like `"abc"` is left as-is and fails the number check, producing a clean 400.

So you write `number` (or a numeric `VRefine`) and read a real number from `ctx.validated.params`; no manual coercion needed.
:::

Access validated parameters through `ctx.validated.params` - it carries the refined type, not the raw string.
The underlying raw params still exists if you need the original:
- Hono - `ctx.req.param()`
- H3 - `event.context.params`
- Koa - `ctx.params`

Refine further with `VRefine` (globally available, no import needed):

```ts [api/users/[id]/index.ts]
export default defineRoute<"users/[id]", [
  VRefine<number, { minimum: 1, multipleOf: 1 }> // positive integer // [!code hl]
]>(({ GET }) => [
  // ...
]);
```

[More on VRefine ›](/validation/refine)

## Multiple Parameters

For routes with multiple parameters, each tuple position maps to the corresponding param.
Positions are optional - omit any you don't need to refine.

```ts [api/users/[id]/[view]/index.ts]
export default defineRoute<"users/[id]/[view]", [
  VRefine<number, { minimum: 1, multipleOf: 1 }>, // id // [!code hl]
  "profile" | "settings" | "data"                 // view // [!code hl]
]>(({ GET }) => [
  GET(async (ctx) => {
    const { id, view } = ctx.validated.params; // [!code hl]
  }),
]);
```

Refinements are positional, not name-based - renaming `[id]` to `[userId]` requires no changes here.

## Splat Parameters

For a splat, the tuple position refines each **element**, not the array itself.
The array wrapping is automatic, so provide just the segment type:

```ts [api/docs/versions/{...numbers}/index.ts]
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
]>(({ GET }) => [
  GET(async (ctx) => {
    const { numbers } = ctx.validated.params; // typed as Array<number>
  }),
]);
```

## Overriding the Default

Params validation runs in the `validate:params` slot.
Claim that slot and your middleware runs instead of it.

Use it when no refinement can express the check.
Resolving a slug against the database, for instance.

Only that target changes. `ctx.validated.params` is no longer set.
Every other target keeps its own validator.
[Details&nbsp;›](/backend/middleware#overriding-validation)
