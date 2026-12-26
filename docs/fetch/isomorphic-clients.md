---
title: Isomorphic Clients
description: >-
    One fetch client, two transports - a same-origin request in the browser
    and an in-process dispatch into your API during SSR. What decides which one runs,
    what the in-process path actually does, how hydration reuses the result, and what happens when an SSR fetch fails.
head:
  - - meta
    - name: keywords
      content: >-
        isomorphic fetch, ssr fetch, in-process dispatch, no network hop, fetch transport,
        hydration reuse, ssr error handling, ssg build time fetch, same-origin request
---

A [fetch client](/fetch/intro) is one function you call the same way everywhere:

```ts
import fetchClients from "_/fetch";

const { GET } = fetchClients["users/[id]"];

const user = await GET([123]); // a route loader, an event handler, a query - same call
```

What changes underneath is the **transport**:

| Where&nbsp;the&nbsp;call&nbsp;runs | Transport | What it costs |
|---|---|---|
| Browser | Global `fetch`, same-origin request | A normal HTTP request |
| Server, during SSR | Direct dispatch into the API app | A function call and an object - no socket, no localhost hop |

There is nothing to configure and no second client to import.

## Nothing is patched

Worth saying plainly, because "isomorphic fetch" elsewhere often means monkey-patching:
`globalThis.fetch` is never touched - not in the browser, not in Node.

The transport is a parameter of the fetch client, not a global that gets swapped:
- In the browser no transport is passed, so the client calls the platform's own fetch, pristine -
with every redirect, credentials, caching, `AbortSignal` semantics, etc.
- On the server the client is constructed with a transport that speaks the same `Request -> Response` contract
and hands the request to the API app instead of to the network.

## What decides which transport you get

Not a setting - **where and when the call happens**:

| Situation | Transport |
|---|---|
| `pnpm dev`, any folder | Network. The dev server is always [client-rendered](/dev-build-run/development-workflow#dev-renders-client-side), so there is no SSR pass to dispatch in |
| Production CSR folder | Network |
| SSR folder, call made **during render** - the route's `load` in `index.ts` | In-process |
| SSR folder, call made **after hydration** - `useEffect`, `onMounted`, an event handler | Network |
| SSG build | In-process (see [below](#ssg-runs-the-same-path-at-build-time)) |

The rule underneath is simple: a fetch that fires while the server is rendering the page runs in the server's process;
a fetch that fires in the browser runs in the browser.

::: tip The dev server never shows you the in-process path
Dev is CSR, so the fetch you are watching in the network tab is the network one - even in a folder with SSR enabled.
Run [pnpm preview](/dev-build-run/production-preview) to exercise the real SSR path.
:::

## What the in-process path actually does

It is not a shortcut around your API. The SSR build bundles the backend in, and the client hands it a real `Request`:

- **Dispatched into the app instance** - `app.fetch(request)` for backends that expose it,
an in-memory injection for the Node-style one. Either way the request goes through the whole chain:
routing, [global](/backend/middleware) and [cascading](/backend/cascading-middleware) middleware,
validation, your handler, [error handling](/backend/error-handling), response shaping.
- **With the page request's headers as defaults.** Cookies, `authorization`, tracing headers from the incoming request are forwarded,
so an authenticated page renders authenticated data. Anything you set on the call itself wins over a forwarded value.
- **Following redirects in-process** - up to the five hops the fetch spec allows,
including the `303` (and `301`/`302` from `POST`) rewrite to `GET`.
- **Without patching anything global.** Only fetch clients switch transports.
Every other `fetch` in your app - a call to a third-party API, say - behaves exactly as it always did.

## Client-side validation is skipped under SSR

The client's pre-flight check exists to save a round trip. During SSR there is no round trip,
so it is disabled automatically and validation runs on the API endpoint only.
[Details&nbsp;›](/fetch/validation)

## Hydration does not refetch

A request made during SSR is not repeated in the browser:

- **React and Solid** reuse the result through their built-in hydration.
- **Vue, Svelte and MDX** reuse the serialized loader result:
the route loader's result is written into the page during SSR and read on the client
before the loader would run again.

So the common pattern - a route loader in `index.ts` that fetches,
a page component that renders the result via `useLoaderData` - costs exactly one call,
made in the server's process, and the browser starts from the finished result.

## When an SSR fetch fails

A failing call during SSR is not the same event as a failing call in the browser,
and it is worth knowing what the server does with it.

The call fails the same way it does in the browser:
a non-2xx response rejects with a `FetchError` carrying the status the API answered,
and a call that got no response rejects with status `0`.

What happens next is decided where the call was made, not by the transport:

- **The loader catches it** and returns something else - the page renders that, with a `200`.
A failure you handled is not a failure of the page.
- **The loader lets it reject** and the route has an [error&nbsp;file](/frontend/validation/errors), or falls back to the root `pages/error.*` -
the error page is server-rendered, with the status the API answered: a `404` from the API makes the page a `404`.
- **The loader lets it reject** and no error file handles it -
the request fails with a generic `500` page, and the error goes to the server log or the [onError](/frontend/server-side-render#onerror-hook) hook.

A `ValidationError` from the fetch client itself can only ever come from the browser,
since the pre-flight check is not there under SSR.

There is no hidden client shell and no `200` masking the failure:
a failed page is visible to monitoring, crawlers and uptime checks.

A `FetchError` is an operational error; a component throwing while rendering is a render error.
Render errors are your responsibility - KosmoJS leaves them to your framework's SSR behavior and docs.
[Details&nbsp;›](/frontend/server-side-render#error-handling)

## SSG runs the same path at build time

[Static generation](/frontend/static-site-generation) is not a third mode.
The build starts a disposable SSR server, requests each route from it, and writes the returned HTML to disk -
so every fetch made during those renders takes the in-process path, inside the build.

Two consequences:

- **Your API runs during the build**, so the build needs the access production has -
the real database, the CMS, whatever your routes read.
That is a CI concern rather than a laptop one: the usual shape is a workflow that ships the sources to the production environment -
or to a runner with the same credentials and network reach - and builds there,
so every page is rendered against exactly the data production would have served.
- **A failed fetch costs you the whole build.** SSG does not fall back to a client shell:
pre-rendering goes through every path, and if any of them failed it writes nothing and throws the collected errors.
[Details&nbsp;›](/frontend/static-site-generation#error-handling)

## What does not change

- **Types.** The same `ResponseT` and parameter types apply on both sides;
nothing about the call signature depends on where it runs.
- **Route loaders and `useLoaderData`.** The loader is defined once in `index.ts`
and every frontend engine provides `_/use` for the page to read it -
the client is a plain promise-returning function underneath.
[Details&nbsp;›](/fetch/integration)

---

[Read&nbsp;more](/essentials/why-http) on why the boundary is there
and why keeping it does not have to cost a round trip.
