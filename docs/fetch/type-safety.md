---
title: Type Safety
description: >-
    Fetch clients are fully typed - parameters, payload, and response all
    mirror the backend route. Access response types on the client with the ResponseT map.
head:
  - - meta
    - name: keywords
      content: >-
        fetch type safety, ResponseT, typed response, response type, end-to-end types,
        typed api client, type inference, useLoaderData types, LoaderDataMap
---

The fetch client mirrors your backend route exactly.
Parameters, payload, and response are all typed from the same route definition -
change the route, and every call site updates with it.

Parameters and payload are checked the moment you call a method: the signature expects the
parameter array and payload shape your route declares, and passing the wrong thing is a
compile error. Nothing to import, nothing to annotate.

```ts [pages/example/page.tsx]
import fetchClients from "_/fetch";

const { GET } = fetchClients["users/[id]"];

await GET([123]);                      // ✅ number param, as declared
await GET(["abc"]);                    // ❌ type error - param must be a number
await GET([123], { query: { q: 1 } }); // ❌ type error - `q` isn't in the query type
```

## Response Types

The response is fully typed at the call site too - awaiting `GET(...)` gives you a value typed
to that route's response, no annotation needed. So most of the time you never name the response
type at all; you just use the result.

What you occasionally need is the response type *out of band* - away from the call,
where there's no awaited result to infer from.

Typing a store, a component prop, or a shared helper are the common cases.
A page's loader result is already typed via `useLoaderData<RouteName>()`, from `LoaderDataMap`.

For those, KosmoJS derives a `ResponseT` map, exported from `_/fetch`.

`ResponseT` is keyed by route name, then request method, and resolves to the response **body**
type declared on that handler - the same type awaiting the method gives you, available as a
name you can reference anywhere.

Given this backend route:

```ts [api/users/[id]/index.ts]
export default defineRoute<"users/[id]", [number]>(({ GET }) => [
  GET<{
    query: { name?: string },
    response: [200, "json", { id: number; name: string; email: string }],
  }>(async (ctx) => { /* ... */ }),
]);
```

the response type is available on the client as:

```ts [pages/example/page.tsx]
import f, { type ResponseT } from "_/fetch";

ResponseT["users/[id]"]["GET"]; // { id: number; name: string; email: string }
```

::: tip Response types are opt-in
An entry exists in `ResponseT` only when the handler declares a `response`.
If a route defines no response type, it has no `ResponseT` entry -
just as it has no response validation. Declare a `response` to get both.
:::

### Without a `response`, the result is `unknown`

This is worth being explicit about, because it is the one case where the client is *not* typed for you.
A method whose handler declares no `response` returns `Promise<unknown>`:

```ts
// api/users/index.ts - no `response` declared
export default defineRoute<"users">(({ GET }) => [
  GET<{
    query: { page?: number },
    // no response schema // [!code hl]
  }>(async (ctx) => {
    // ...
  }),
]);
```

```ts
const users = await fetchClients["users"].GET();
users.length;  // ❌ 'users' is of type 'unknown'
```

`unknown` is deliberate rather than `any`: nothing was declared, so nothing is claimed,
and TypeScript makes you say what you expect instead of silently trusting it.

Declaring `response` on the handler is what fixes it - and it is the same one line that
turns on response validation and the OpenAPI response schema:

```ts
GET<{
  response: [200, "json", Array<User>] // [!code hl]
}>(async (ctx) => { /* ... */ })
```

```ts
const users = await fetchClients["users"].GET();
users.length;  // ✅ Array<User>
```

So the practical rule: **declare `response` on any handler whose result the frontend consumes.**
Params and payload are typed from the route definition regardless - it is only the return value that depends on `response`.

## Multiple Responses

A handler can declare a union of responses - different status codes returning different bodies.
`ResponseT` follows, collapsing to a union of the body types:

```ts [api/users/index.ts]
export default defineRoute<"users">(({ POST }) => [
  POST<{
    json: NewUser,
    response:
      | [201, "json", User]             // created - full record
      | [202, "json", { queued: true }] // accepted for async processing
      | [409]                           // conflict, no body
  }>(async (ctx) => {
    // response must comply with one of the defined schemas
  }),
]);
```

Variants without a body - no third tuple element, like the bare `[409]` above -
contribute nothing to the type, so they drop out of the union:

```ts [pages/example/page.tsx]
import f, { type ResponseT } from "_/fetch";

ResponseT["users"]["POST"]; // User | { queued: true }
```

## Using Response Types

`ResponseT` gives you a route's response body type by name and method,
so you can type anything that holds, returns or receives that data without repeating its shape.
Import the type from `_/fetch` wherever you need it.

### Typing props and helpers

```tsx [components/UserCard.tsx]
import type { ResponseT } from "_/fetch";

type User = ResponseT["users/[id]"]["GET"];

export function UserCard({ user }: { user: User }) {
  return <div>{formatUser(user)}</div>;
}

export function formatUser(user: User) {
  return `${user.name} [${user.email}]`;
}
```

The same alias works in a shared helper, a store, or any other module
that needs the route's response type without making a request.

### Typing stores and shared state

```ts [stores/users.ts]
import type { ResponseT } from "_/fetch";

type User = ResponseT["users/[id]"]["GET"];

export const users = new Map<number, User>();

export function upsertUser(user: User) {
  users.set(user.id, user);
}
```

Calling a fetch client directly usually needs no annotation - returned value already infers this exact type.
`ResponseT` is for places where the type must be named without a call: props, stores, callbacks and shared module state.

### In loaders

Loaders use the same type underneath: a route-name `load` takes its result type from `ResponseT`,
and `useLoaderData<RouteName>()` exposes the resolved result to the page.

Function loaders need an explicit return annotation - KosmoJS reads it from
source to type `LoaderDataMap` - so `ResponseT` is a natural name to use:

```ts [pages/users/[id]/index.ts]
import { defineRoute } from "_/pages";
import fetchClients, { type ResponseT } from "_/fetch";

type User = ResponseT["users/[id]"]["GET"];

export default defineRoute<"users/[id]", [number]>({
  async load({ params }): Promise<User> {
    return fetchClients["users/[id]"].GET([params.id]);
  },
});
```

`ResponseT` is the single source for the response shape:
change the route's `response` definition and every prop, store, helper and loader typed through it updates,
surfacing mismatches at compile time instead of in production.
