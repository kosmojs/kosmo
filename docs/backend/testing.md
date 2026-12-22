---
title: Backend Testing
description: >-
    Run your API routes through the real stack - routing, middleware, validation, error handling -
    with no network, no server, and no mocks.
head:
  - - meta
    - name: keywords
      content: backend testing
---

Backend testing in KosmoJS runs your API routes through the real stack with no network, no running server, and no mocks.

The same in-process dispatch that lets an isomorphic fetch client call your backend during SSR is pointed at your test runner instead.

This is possible because KosmoJS already keeps the client/server boundary as an HTTP call that costs nothing on the server.
Tests reuse that path rather than re-implementing it.

Backend testing is enabled by default with seeding off:

~~~ts
export default defineConfig({
  backend: {
    // ...
    test: { seed: false }, // [!code hl]
  },
});
~~~

The harness is generated, and existing `index.test.ts` / `index.spec.ts` files under `api/`
are discovered and run. No starter test files are written for routes.

Set `test: true` (or `test: { seed: true }`) to seed a starter `index.test.ts` beside each route.
Set `test: false` to disable testing for the folder.

## The test option

The option signature is identical on `backend` and `frontend`, with seeding off by default.

The one difference is where files land. Backend seeding writes a starter `index.test.ts` beside each route in `api/` dir.

<!-- @include: ../parts/testing/options.md -->

## The seed option

<!-- @include: ../parts/testing/seed.md -->

## Test environment

Tests load the env files of their mode, so the backend reads `.env.test` and `.env.test:backend`.
Scoped files win over plain ones, which lets the sides of one project use different databases:

~~~txt
# .env.test:backend
DATABASE_URL=file:test-api.db
~~~

Backend tests run in the Vitest worker, and routes are dispatched in that same process,
so the test file and every handler see the same values.
[Env files&nbsp;›](/essentials/env-files#scoped-files)

::: tip Per-side values belong in env files
`viteConfig.define` is a compile-time replacement resolved once across the projects of a test run,
so the last project's value applies to all of them. Use scoped env files for values that differ per side.
:::

## The harness

`_/test/api` exports `prepareHarness`. Pass it a route name and it returns a client bound to that route.

~~~ts
import { describe, test } from "vitest";

import { prepareHarness } from "_/test/api";

const { client, clients, route } = await prepareHarness("account");

describe(route, () => {
  test.todo(route);
});
~~~

Harness clients are regular fetch clients in every way except one:
a successful call resolves to `{ body, response }` instead of just the body.

Failures throw as they do in the app - a non-2xx response rejects with a `FetchError`
carrying `status`, `statusText`, `response`, and the parsed `body` -
so the response is available on both paths.

~~~ts
import { FetchError } from "kosmojs";

const { body, response } = await client.POST([], { json: { some: "data" } });
expect(response.status).toEqual(200);
expect(body).toMatch("...");

const error = await client.POST([], { json: {} }).catch((e) => e);
expect(error).toBeInstanceOf(FetchError);
expect(error.response.status).toEqual(400);
expect(error.body).toMatchObject({ error: "..." });
~~~

A redirect is a non-2xx response too: the in-process transport does not follow it,
so it rejects with a `FetchError` whose `response` carries the `Location` header.

## Scoped headers

`withHeaders` runs a callback with headers merged over whatever is already in scope.
Use it to test an authenticated subtree without mutating module state.

~~~ts
import { prepareHarness, withHeaders } from "_/test/api";

const { client, route } = await prepareHarness("account");

test(route, async () => {
  await withHeaders({ authorization: "Bearer test" }, async () => {
    await client.GET();
  });
});
~~~

`setHeaders` applies headers to every call in the file. `clearHeaders` is the way back.

~~~ts
import { setHeaders } from "_/test/api";

// For every test in the file.
setHeaders({ authorization: "Bearer test" });

describe("...");
~~~

## Calling other routes

`prepareHarness` also returns `clients` for the case where an inner route needs to be called alongside the current one.

~~~ts
import { prepareHarness } from "_/test/api";

const { clients, route } = await prepareHarness("account");

test(route, async () => {
  const { body } = await clients["another/route"].GET();
  // ...
});
~~~

Use `clients` when a test needs to exercise a sibling or nested route without leaving the harness.
The same transport swap applies, so these calls also stay in-process.

## Running tests

<!-- @include: ../parts/testing/running-tests.md -->
