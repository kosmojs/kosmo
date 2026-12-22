---
title: Frontend Testing
description: >-
    Test pages against a real server - drive a real browser,
    or assert on server-rendered HTML with no browser at all.
head:
  - - meta
    - name: keywords
      content: frontend testing, ssr testing, playwright, puppeteer, cheerio
---

A frontend test in KosmoJS runs against a real server.
No DOM shim stands in for the page - the test requests a live URL and asserts on what comes back.

It is the same transport trick the backend harness uses, seen from the other end.
The dev server that normally serves your pages is started on a random port for the duration of the run,
and `page.href()` hands you its address.

The dev server renders on the client, so by default a test drives a real browser to see the page.
For a folder with SSR enabled, the harness can serve server-rendered HTML instead,
and a test can assert on it without a browser - see [the ssr option](#the-ssr-option).

Frontend testing is enabled by default with seeding off:

~~~ts
export default defineConfig({
  frontend: {
    // ...
    test: { seed: false }, // [!code hl]
  },
});
~~~

The harness is generated, and existing `index.test.ts` / `index.spec.ts` files under `pages/`
are discovered and run. No starter test files are written for routes.

Set `test: true` (or `test: { seed: true }`) to seed a starter `index.test.ts` beside each route.
Set `test: false` to disable testing for the folder.

## The test option

The option has the same shape on `frontend` and `backend`, with seeding off by default.

The one difference is where files land. Frontend seeding writes a starter `index.test.ts` beside each route in `pages/` dir.

<!-- @include: ../parts/testing/options.md -->

## The seed option

<!-- @include: ../parts/testing/seed.md -->

## The ssr option

Frontend only. Whether the harness serves an SSR-enabled folder with SSR:

~~~ts
export default defineConfig({
  frontend: {
    // ...
    ssr: true,
    test: {
      ssr: true, // [!code ++]
    },
  },
});
~~~

Defaults to `false`: the dev server starts much faster,
and a browser renders the same page from either server.

Set it to `true` to assert on the server-rendered HTML itself.
The response is then the full page, so a lightweight parser like Cheerio is enough,
with no browser to install or launch:

~~~ts
import { load } from "cheerio";
import { describe, expect, test } from "vitest";

import { prepareHarness } from "_/test/pages";

const { page, route } = await prepareHarness("account");

describe(route, () => {
  test(route, async () => {
    const $ = load(await fetch(page.href()).then((r) => r.text()));
    expect($("h1").text()).toBe("Account");
  });
});
~~~

The option has no effect on a folder without SSR enabled.

::: tip The server is a separate process
With `ssr: true` the harness serves the app from a child process.
The frontend's server-side env values are passed into that process,
so the test worker and the server see the same values.
:::

## Test environment

Frontend tests load `.env.test` and `.env.test:frontend`.
Unprefixed keys are server-side values for the SSR server and the in-process API;
only `VITE_*` keys reach `import.meta.env`:

~~~txt
# .env.test:frontend
DATABASE_URL=file:test-pages.db
VITE_API_URL=http://localhost:4556/api
~~~

[Env files&nbsp;›](/essentials/env-files#scoped-files)

::: tip Per-side values belong in env files
`viteConfig.define` is a compile-time replacement resolved once across the projects of a test run,
so the last project's value applies to all of them. Use scoped env files for values that differ per side.
:::

## The harness

`_/test/pages` exports `prepareHarness`.
Hand it a route name and it returns the pieces a frontend test needs:

~~~ts
import { describe, test } from "vitest";

import { prepareHarness } from "_/test/pages";
import { browser } from "./browser";

const { page, pages, route, base } = await prepareHarness("account");

describe(route, () => {
  test(route, async () => {
    const tab = await browser.newPage();
    await tab.goto(page.href());
  });
});
~~~

- `page` - the current page, with `href()` for building its URL
- `pages` - every other page, keyed by route name
- `route` - the route name you passed in
- `base` - the origin the harness is serving from

## API setup with the backend harness

A frontend test in a folder that also has a backend can import the API harness from `_/test/api`
and use the clients it returns.

There is no URL and no network - the calls dispatch into the backend app in-process,
exactly like the [backend harness](/backend/testing#the-harness).

~~~ts
import { prepareHarness as prepareApiHarness } from "_/test/api";
import { prepareHarness } from "_/test/pages";

const { clients } = await prepareApiHarness("todos");
const { page } = await prepareHarness("index");

const todos = clients["todos"];
const todo = clients["todos/[id]"];

const { body } = await todos.POST([], { json: { title: "Write the docs" } });
await todo.PATCH([body.id], { json: { completed: true } });

const html = await fetch(page.href()).then((response) => response.text());
~~~

The clients are keyed by route name,
and their call shape matches the app's [fetch clients](/fetch/start): params first, payload second.

They differ only in returning `{ body, response }` on success instead of just the body;
failures throw as usual, with a non-2xx response rejecting with a `FetchError` carrying `status`, `response`, and the parsed `body`.

::: tip Seeded data and the SSR server
With [`test.ssr`](#the-ssr-option) the page is served from a child process,
while these API clients run in the test worker.
A file-backed database configured in `.env.test:frontend` is loaded by both,
so setup writes are visible to the rendered page.
An in-memory database would give the worker and the server separate stores.
:::

Only the page request itself uses `fetch` - or a browser driver -
because the page harness hands you a real URL on the disposable server.

## Navigating with `page.href()`

`href()` is the usual way in. It returns an absolute URL on the harness's origin, typed against the route's own params:

~~~ts
href: (params?: [id: string | number], query?: Record<string, unknown>)
~~~

Pass a params tuple for dynamic segments, and an optional query object for everything else:

~~~ts
const tab = await browser.newPage();
await tab.goto(page.href());
~~~

The backend harness never gives you a URL, because there is nothing to navigate to.
<span class="text-nowrap">On frontend</span>, the URL is the whole point -
it carries the port the disposable server is listening on.

## The base property

`base` is the origin requests go to - something like `http://127.0.0.1:20557`.
The port is drawn at random for each run; the host comes from the [kosmo.devHost](/essentials/config#project-settings-package-json) key in `package.json`.

You will rarely reach for it directly. `page.href()` already composes `base` with the route's path,
params, and query, and that covers almost every test.

Use `base` yourself only when you need to build a URL the harness does not model -
a static asset, an absolute link, a target outside the route tree.

## Other routes via pages property

`pages` lets a single test touch a page other than the current one, without spinning up a second harness:

~~~ts
import { prepareHarness } from "_/test/pages";

const { pages, route } = await prepareHarness("account");

test(route, async () => {
  const tab = await browser.newPage();
  await tab.goto(pages["another/page"].href());
});
~~~

Same origin, same server, no extra setup.

## What you bring yourself

**The browser.** KosmoJS will not choose one for you. Launch Playwright, Puppeteer,
or whichever driver you prefer in your test setup, and point it at the URLs the harness produces.
The harness owns the server, not the client.
With [ssr](#the-ssr-option) on, a plain `fetch` and an HTML parser may be all you need.

**Header helpers.** `withHeaders`, `setHeaders`, and `clearHeaders` have no frontend counterpart.
In a browser, headers and cookies belong to the browser - set them through the driver's own API,
or carry state through `page.href()`'s query argument.

## Running tests

<!-- @include: ../parts/testing/running-tests.md -->
