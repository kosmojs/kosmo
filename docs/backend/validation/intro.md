---
title: Backend Validation
description: >-
  Runtime validation for API routes - params, payloads and responses derived from
  TypeScript types, read through ctx.validated, and handled in api/errors.ts.
head:
  - - meta
    - name: keywords
      content: >-
        backend validation, request validation, response validation, params,
        payload, query, headers, cookies, ctx.validated, ValidationError
---

Backend validation runs on every request an API route handles. The schema comes from the
types you write on the route - no separate schema language and no schema to keep in sync.
It is enabled by default for any folder with a backend.

```ts [api/users/[id]/index.ts]
export default defineRoute<"users/[id]", [number]>(({ GET }) => [
  GET<{
    query: { include?: "posts" | "comments" }; // [!code hl:2]
    response: [200, "json", User];
  }>(async (ctx) => {
    const { id } = ctx.validated.params; // number
    const { include } = ctx.validated.query;

    return ctx.json(await getUser(id, include));
  }),
]);
```

Validated values land in `ctx.validated.<target>`. A failed check throws a
[`ValidationError`](/backend/validation/error-handling), which `api/errors.ts` turns into a response -
usually a `400`.

## What a request can validate

| Target | Where it comes from | Coercion |
|---|---|---|
| [`params`](/backend/validation/params) | route params, refined by the `defineRoute` tuple | numbers |
| [`json` / `form` / `raw`](/backend/validation/payload) | request body - one body target per handler | native (`json`) or none |
| [`query`](/backend/validation/payload#validation-targets) | URL search params | numbers and booleans |
| [`headers` / `cookies`](/backend/validation/payload#validation-targets) | request metadata | none |
| [`response`](/backend/validation/response) | what the handler returns | native |

Every method handler accepts a type argument object with these keys. A body target on `GET`,
or two body targets on one handler, is reported at dev time and the affected schema is disabled.

## Why it is end-to-end

The same types that validate the request also drive:

- the typed [fetch client](/fetch/intro) the frontend calls,
- client-side validation before that call is sent,
- the [OpenAPI 3.1 spec](/openapi/intro).

That is the point of [runtype validation](/validation/intro): one definition, several outputs.

## Shared concepts

The mechanics are not backend-specific:

- [Runtime validation](/validation/intro) - how types become schemas.
- [VRefine](/validation/refine) - JSON Schema constraints on any type.
- [Type names](/validation/type-names) - what resolves, and what does not.
- [Silent Failure Checklist](/validation/gotchas) - mistakes that typecheck and fail at runtime.

## In this section

- [Params](/backend/validation/params) - tuple refinements and coercion.
- [Payloads](/backend/validation/payload) - body and metadata targets.
- [Responses](/backend/validation/response) - declared responses and production policy.
- [Skip Validation](/backend/validation/skip-validation) - per-target runtime opt-out.
- [Validation Errors](/backend/validation/error-handling) - `ValidationError` and localized messages.
