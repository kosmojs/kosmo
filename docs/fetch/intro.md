---
title: Fetch Clients
description: >-
    KosmoJS automatically derives fully-typed, lazy fetch clients with runtime validation for every API route.
    End-to-end type safety from frontend to backend, with per-route validation schemas loaded on demand.
head:
  - - meta
    - name: keywords
      content: fetch clients, typed api client, runtime validation, type safety,
        api consumption, validation schemas, isomorphic fetch clients, in-process dispatch
---

When you define an API route with typed parameters, payloads, and responses,
KosmoJS derives a corresponding fetch client - automatically, as part of the same build step.

The result is a fully-typed client that mirrors your route definition exactly.
Parameters, payload shape, response type - all derived from the same source.
Change your API, and the client updates with it. No manual sync required.

The `_/fetch` map is derived into `var/lib/<folder>/fetch/index.ts` and reached as `_/fetch`.
You import the map; you never edit it - `var/lib/` is [regenerated](/essentials/project-structure#path-mappings) on every change.

## Fetch clients

The `_/fetch` map is lazy.
Each entry is a small wrapper that imports its route asset on first request,
so importing `_/fetch` loads no clients and no validation schemas.

Each client in the map exposes:

- **HTTP method functions** - `GET`, `POST`, `PUT`, etc., accepting parameters and payloads
typed to match your route definition and returning typed response promises.
[Details&nbsp;›](/fetch/start)

- **`loadValidationSchemas()`** - resolves to the same schemas used for server-side validation,
for client-side form validation with `check`, `errors`, `errorMessage`, `errorSummary`, and `validate` methods.
The schemas load on first use - with the route client or through this method.
[Details&nbsp;›](/fetch/validation)

## Using the Client

Import the fetch map and pick the client for your route by path:

```ts [pages/example/page.tsx]
import fetchClients from "_/fetch";

const { GET } = fetchClients["users/[id]"];

const response = await GET([123]);
```

Clients and their schemas land in `var/lib/<folder>/assets/`, alongside other derived artifacts (validation routines, OpenAPI spec).
Everything is updated automatically in the background as you modify routes during development.

## Isomorphic Clients

The same client works in both CSR and SSR - identical code, no server functions or RPC layer to define.
In the browser it issues a normal same-origin request; during SSR it dispatches to the matched API route in-process,
with no network layer and no round-trip latency.

[Isomorphic clients&nbsp;›](/fetch/isomorphic-clients)
