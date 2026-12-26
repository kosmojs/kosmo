---
title: Error Files
description: >-
  error.<ext> files render ValidationError, FetchError and HTTPError for a page,
  layout and their descendants - props, nearest-ancestor resolution, the root fallback,
  unmatched URL 404s, and framework differences.
head:
  - - meta
    - name: keywords
      content: >-
        error.tsx, error.vue, error.svelte, error.mdx, page errors, ValidationError,
        FetchError, HTTPError, operational errors, error boundary, root error page, 404
---

An **error file** renders when a page's data layer fails:
params or query validation, a loader, or a fetch client call.
The root `pages/error.*` also renders unmatched URLs as a 404.

Error files are not rendering-error boundaries; those are the framework's
[error boundaries](/frontend/error-boundaries).

```txt
pages/
  error.tsx         <- default error file: covers routes without a nearer one,
                       and unmatched URLs as a 404
  dashboard/
    index.ts
    page.tsx
    error.tsx       <- covers /dashboard and everything below it
    settings/
      index.ts
      page.tsx
      error.tsx     <- a nearer error file wins for /dashboard/settings
```

The file is `error.tsx`, `error.vue`, `error.svelte` or `error.mdx`,
matching the folder's frontend stack.
It is seeded when created empty, like `page.*` and `layout.*`.
The root file's seeded boilerplate includes a 404 branch for unmatched URLs.

Page validation runs before the route's loader, so an invalid page never runs its loader.

::: tip Error files are UI-only
They do not validate or load route data, and `useLoaderData()` is page-only -
it has nothing to read in an error page.
:::

## Nearest ancestor wins

An error file covers its own route and every descendant. A nested error file replaces the
parent one for that subtree; files do not stack.

The root `pages/error.*` is the end of the chain: a route with no nearer error file falls back to it.
It therefore covers every route in the source folder by default,
as well as unmatched URLs that match no route at all.

Error files are resolved for layouts too where the framework supports layout-level error files.
A layout that throws before its page renders uses the nearest error file at or above the layout;
a descendant page's error file does not cover a layout failure.

An error file is scanned next to an `index.ts`, so a layout-only folder has no error file of its own.
It inherits the nearest one from an ancestor folder - or the root `pages/error.*`.

The root error file is seeded again on the next build if missing, so every source folder has this fallback.
Render errors still propagate to the framework's own error path or to the
[layout boundary](/frontend/error-boundaries).

## What it catches

Only **operational errors**:

| Error | Source |
|---|---|
| `ValidationError` | page params/query, or a fetch client's client-side validation |
| `FetchError` | a fetch client call that returned a non-2xx status or failed in transport |
| `HTTPError` | an explicitly thrown status/message from application code |

The page contract is validated before the route's loader in `index.ts` runs,
so a `ValidationError` wins over anything that loader would have fetched.

- React Router awaits loaders, so a loader throw reaches the route's `ErrorBoundary`.
- Vue's loader guard awaits loaders and records operational failures for the route wrapper.
- Svelte's and MDX's routers catch route loader failures alongside validation.
- Solid's router does not await the route loader on the server;
the route error boundary observes the route data promise,
so a rejected loader still renders the error file.

A rendering bug is not caught. It continues to the layout's
[error boundary](/frontend/error-boundaries), so the error file stays a data-layer page,
not a catch-all fallback.

## Props

Every error file receives the same shape:

```ts
import type {
  FetchError,
  HTTPError,
  ValidationError,
} from "kosmojs";

type PageErrorProps = {
  kind: "validation" | "fetch" | "http";
  error: (ValidationError | FetchError | HTTPError) & { status?: number };
  reset?: () => void;     // retry / revalidate, framework-dependent
  params?: Record<string, unknown>;
  query?: Record<string, unknown>;
};
```

`params` and `query` are the **raw** values the router matched, in every framework -
they are not validated or coerced like the loader context or the page's `_/use` hooks.

A failed validation may never have produced coerced values at all,
so params stay strings and query values keep the router's original strings and arrays.
Treat them as diagnostic context for the failed request, not as typed route data.

`error` is a real class instance, so `instanceof` works when you need class-specific fields:

```tsx
import { errorPageFactory } from "_/pages";
import { FetchError, ValidationError } from "kosmojs";

export default errorPageFactory((props) => {
  if (props.error instanceof ValidationError) {
    return <p>{props.error.message}</p>;
  }
  if (props.error instanceof FetchError) {
    return <p>Request failed ({props.error.status})</p>;
  }
  return <button onClick={props.reset}>Try again</button>;
});
```

`kind` is the category already resolved by the framework: `"validation"`, `"fetch"` or `"http"`.
Use it when `instanceof` is not reliable - for example when the error crosses a bundle boundary,
comes from a duplicated copy of `kosmojs`, or you only need the category without importing the classes:

```tsx
import { errorPageFactory } from "_/pages";

export default errorPageFactory((props) => {
  if (props.kind === "validation") {
    return <p>{props.error.message}</p>;
  }
  if (props.kind === "fetch") {
    return <p>Request failed</p>;
  }
  return <button onClick={props.reset}>Try again</button>;
});
```

### Unmatched URLs and the 404

There is no separate `404` kind. For an unmatched URL, the root `pages/error.*` receives
`kind: "http"` and an `HTTPError` with `status: 404`.

```tsx
import { errorPageFactory } from "_/pages";

export default errorPageFactory((props) => {
  if (props.error.status === 404) {
    return <h1>404 - Not Found</h1>;
  }

  return <p>{props.error.message}</p>;
});
```

The root error file's seeded boilerplate includes this 404 branch.
Per-route error files only render for matched routes and do not get that branch.

An explicit `new HTTPError([404, "Not found"])` thrown by a route still reaches the nearest error file
with `kind: "http"` and `status: 404`.

## ValidationError

Thrown when page params/query or a fetch client's local payload/params fail validation:

```ts
class ValidationError extends Error {
  name: `${target}ValidationError`; // paramsValidationError, jsonValidationError, ...
  target:
    | "params"
    | "query"
    | "json"
    | "form"
    | "raw"
    | "headers"
    | "cookies"
    | "response";
  errors: Array<{
    keyword: string;   // JSON Schema keyword, e.g. "type"
    path: string;      // JSON Pointer to the invalid field, e.g. "/id"
    message: string;   // human-readable field message
    params?: Record<string, unknown>; // constraint values
    code?: string;     // optional code for i18n / custom handling
  }>;
  message: string;      // same as errorMessage
  errorMessage: string;
  errorSummary: string;
  route: string;
  data: unknown;        // the value that failed validation
}
```

A page failure throws before the page component is created.
A fetch client failure throws before the request is sent,
so `target` names the local target (`json`, `form`, ...) rather than the server response.
`errors` carries field-level detail;
`errorMessage` is the formatted message and `errorSummary` a short count.

## Localized validation messages

Page validation uses the same [`validation.messages`](/essentials/config#validation-messages) configuration
as backend validation.

The frontend reads the named cookie (default: `lang`); when it is absent it falls back to `default`, then `en`.

KosmoJS only reads the cookie - the language-switching UI is yours.

Only validation messages are localized; other errors stay in English and are intended for development, not user-facing pages.

## FetchError

A fetch client throws `FetchError` when a call returns a non-2xx status,
fails in transport, or returns a body it cannot parse:

```ts
class FetchError extends Error {
  route?: string;        // the route name the client called
  method?: string;       // GET, POST, ...
  url?: string;          // the URL that was requested
  status: number;        // 0 when no response was received
  statusText: string;
  response?: Response;   // present for an HTTP error
  body?: unknown;        // the parsed error body
}
```

`status` is the HTTP status, or `0` when the transport failed before a response arrived.
`body` holds the parsed error body when one was available.

## HTTPError

Throw `HTTPError` from application code - a route loader in `index.ts`, or a component -
when you want a specific status and message to reach the nearest error file:

```ts
import { HTTPError } from "kosmojs";

throw new HTTPError([503, "Service unavailable"]);
```

```ts
class HTTPError extends Error {
  status: number;
  message: string;
}
```

## Framework behavior

:::tabs key:frontend variant:code
== React
```tsx
// pages/dashboard/error.tsx
import { errorPageFactory } from "_/pages";

export default errorPageFactory((props) => {
  if (props.kind === "fetch") {
    return <p>Request failed</p>;
  }

  return (
    <section>
      <h1>Dashboard unavailable</h1>
      <p>{props.error.message}</p>
      <button type="button" onClick={props.reset}>
        Retry
      </button>
    </section>
  );
});
```

The page contract is validated in the route loader wrapper,
before the route's `load` in `index.ts` runs.

The wrapper loads the page's assets module once, validates params/query,
and then calls the route loader with the validated context.

A `ValidationError` reaches React Router's route `ErrorBoundary`, which renders the nearest `error.tsx`.

`useParams()` / `useSearchParams()` only coerce the already-validated page values.

`reset` revalidates the route.

== Solid
```tsx
// pages/dashboard/error.tsx
import { errorPageFactory } from "_/pages";

export default errorPageFactory((props) => {
  if (props.kind === "fetch") {
    return <p>Request failed</p>;
  }

  return (
    <section>
      <h1>Dashboard unavailable</h1>
      <p>{props.error.message}</p>
      <button type="button" onClick={props.reset}>
        Retry
      </button>
    </section>
  );
});
```

The page contract is validated in the route preload wrapper,
before the route's `load` in `index.ts` runs.

The `<Errored>` boundary observes the route data promise,
so the error file renders even when the page never reads loader data.

`useParams()` / `useSearchParams()` only coerce the already-validated page values.

`reset` resets the boundary.

== Vue
```vue
<!-- pages/dashboard/error.vue -->
<script setup lang="ts">
import type { PageErrorProps } from "kosmojs";

const props = defineProps<PageErrorProps>();
</script>

<template>
  <section>
    <h1>Dashboard unavailable</h1>
    <p v-if="props.kind === 'fetch'">Request failed</p>
    <p v-else v-text="props.error.message"></p>
    <button v-if="props.reset" type="button" @click="props.reset">
      Retry
    </button>
  </section>
</template>
```

The page contract is validated in the router's loader guard,
before the route's `load` in `index.ts` runs.

A `ValidationError` is recorded on the route, and the route wrapper renders the nearest `error.vue`.

### Imported prop types and TypeScript 7
`defineProps<PageErrorProps>()` needs Vue's SFC compiler to read the imported type
through TypeScript's compiler API. With `typescript@7` that API is unavailable
and the build fails with `No fs option provided to compileScript...`.
Until this is fixed upstream, use TypeScript 5.x, or declare the props type locally:

```vue
<script setup lang="ts">
type PageErrorProps = {
  kind: "validation" | "fetch" | "http";
  error: { message?: string };
  reset?: () => void;
  params?: Record<string, unknown>;
  query?: Record<string, unknown>;
};

const props = defineProps<PageErrorProps>();
</script>
```

== Svelte
```svelte
<!-- pages/dashboard/error.svelte -->
<script lang="ts">
  import type { PageErrorProps } from "kosmojs";

  let { kind, error, reset }: PageErrorProps = $props();
  const message = $derived(error.message || "Unknown error occurred");
</script>

<section>
  <h1>Dashboard unavailable</h1>
  {#if kind === "fetch"}
    <p>Request failed</p>
  {:else}
    <p>{message}</p>
  {/if}
  {#if reset}
    <button type="button" onclick={reset}>Retry</button>
  {/if}
</section>
```

The router validates the page contract and runs the route's `load` in one step.

An operational failure becomes `pageError` and renders the nearest `error.svelte` as the page,
inside the route's layouts. Page hooks read the validated values; layouts get raw values.

`reset` reloads the page.

== MDX
```mdx
{/* pages/dashboard/error.mdx */}
export default function DashboardError(props) {
  return (
    <section>
      <h1>Dashboard unavailable</h1>
      <p>{props.error.message || "Unknown error occurred"}</p>
      {props.reset ? (
        <button type="button" onClick={props.reset}>
          Retry
        </button>
      ) : null}
    </section>
  );
}
```

The error component is the MDX document itself and receives the same `PageErrorProps`
as every other framework on its default export (or as `props` in the document root);
the seeded `error.mdx` uses them to show the message and reset button.
:::

## SSR and CSR

Validation runs on both sides, before the route loader, so an invalid page never starts its fetch.
Under SSR, the error file renders in the server pass where the framework boundary supports it:

- React Router renders it from the loader error through the route `ErrorBoundary`;
- Vue, Solid, Svelte and MDX render it inside the page's layouts,
or at the failing layout where the framework supports layout-level error files.

A failure thrown by a layout during render is different:
that is a <span class="text-nowrap">**render error**</span>,
not an operational error, so it is not handled by an error file.
React Router does not emit error-boundary fallback HTML for a render-time failure;
render errors are your responsibility and follow your framework's SSR error handling docs.

An asynchronous loader failure follows the same framework rules:

- Vue's loader guard records operational failures for the route wrapper.
- Svelte's and MDX's routers record route loader failures alongside validation.
- Solid's `<Errored>` boundary observes the route data promise,
so a rejected loader renders the error file even when the page never reads its data.

Render errors are your responsibility - KosmoJS does not catch them or fall back to CSR.
See [Render errors are your responsibility](/frontend/server-side-render#render-errors-are-your-responsibility).

A server-rendered error page answers the error's status:
`404` for invalid params, `400` for an invalid query,
the API's status for a `FetchError`, and an `HTTPError`'s own status.
[Details&nbsp;›](/frontend/server-side-render#operational-errors-answer-their-status)

Under CSR the error file renders after the client router resolves the route.
The HTTP status is whatever the host served for the document - typically `200`;
error files do not change it.

A page-contract failure is no exception:
`?filter=bogus` renders the error file in a successful HTTP response, because the document itself rendered.
If the request must be rejected with a `4xx`, that decision belongs to the API or to a proxy, not to the page.

Validation reports the page's own message, not a message returned by an API call.
When the page contract rejects a value, the loader does not run,
so an API error such as `"Unknown filter"` is never fetched.

Make the page contract's message sufficient for the visitor,
or show details from `error.errors` in the error file.

## Unmatched URLs use the root error file

There is no separate `pages/404.*` page.
An unmatched URL renders the root `pages/error.*` with `kind: "http"`
and an `HTTPError` whose `status` is `404`, and during SSR the server answers with a `404` status.

A per-route error file handles a route that matched but failed in its data layer;
the root error file is the default fallback for both cases - route errors with no nearer error file,
and URLs that match no route at all.
[Error pages&nbsp;›](/frontend/error-pages)
