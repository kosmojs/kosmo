---
title: Error Handling
description: >-
    Fetch clients always throw on failure, so every failure is catchable.
    Distinguish ValidationError from network and server errors,
    and handle them with a try-catch or an error boundary at layout or app level.
head:
  - - meta
    - name: keywords
      content: >-
        fetch error handling, ValidationError, error boundary, try-catch,
        network errors, loader errors, tanstack query errors, throwOnError
---

Fetch clients always **throw on failure**.

Every failure - a validation error before the request, an HTTP error status, or a network/transport failure -
surfaces as a thrown error you can catch.

The return type stays the response type; a failed call never resolves to `undefined`,
and nothing is silently swallowed.

## Catching Errors

Wrap a call in `try/catch` and branch on the error type:

```ts [pages/example/page.tsx]
import fetchClients, { FetchError, ValidationError } from "_/fetch";

const useFetch = fetchClients["users/[id]"];

try {
  const response = await useFetch.POST([userId], payload);
} catch (error) {
  if (error instanceof ValidationError) {
    // data didn't pass validation - no request was made
    console.error("Invalid data:", error.errorMessage);
  } else if (error instanceof FetchError) {
    // HTTP error status, or a transport failure (status 0)
    console.error("Request failed:", error.status, error.message);
  }
}
```

Three failure kinds reach that `catch`:

- **`ValidationError`** - parameters or payload failed client-side validation.
Thrown before any network request, so nothing was sent.
Carries the same structured detail as a server-side `ValidationError`,
so you can surface field-level feedback immediately.
[Details&nbsp;›](/backend/validation/error-handling)
- **`FetchError` with a status** - the request was sent and the server responded with a non-2xx status.
The error carries `status`, `statusText`, `response`, and the parsed `body`.
- **`FetchError` with `status: 0`** - the request never completed
(DNS failure, connection refused, server down). The original transport error is the `cause`.

Every failure throws, so a plain `try/catch` around the call catches it. Nothing is swallowed.
[FetchError fields&nbsp;›](/frontend/validation/errors#fetcherror)

## Error Boundaries

For anything beyond a single call, you don't want a `try/catch` per call.
A page route can hand data-layer failures to its nearest
[`error.<ext>`](/frontend/validation/errors) file, falling back to the root `pages/error.*`;
render errors still belong to an **error boundary** mounted at layout level.

Because the client throws naturally, a fetch failure propagates like any other thrown error
and the nearest boundary catches it - so one boundary covers every call rendered beneath it.

Each framework provides its own boundary; mount it where you want failures to be caught
(usually the layout, so it wraps every page):

- **React** - an error boundary component (a class boundary or `react-error-boundary`).
- **Solid** - `<Errored fallback={...}>` from `solid-js` around the layout's content.
- **Vue** - a wrapper using `onErrorCaptured`, or `app.config.errorHandler` globally.
- **Svelte** - `<svelte:boundary>` where available, otherwise handle at the data/load layer.
- **MDX** - renders through Preact, so it uses a Preact boundary (`useErrorBoundary` from `preact/hooks`).

A layout-level boundary for each framework:

:::tabs key:frontend variant:code
== React
```tsx
// React: pages/dashboard/layout.tsx
import { ErrorBoundary } from "react-error-boundary";

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <ErrorBoundary
      fallbackRender={({ error, resetErrorBoundary }) => (
        <div role="alert">
          <p>Something went wrong: {error.message}</p>
          <button onClick={resetErrorBoundary}>Try again</button>
        </div>
      )}
    >
      {children}
    </ErrorBoundary>
  );
}
```

== Solid
```tsx
// Solid: pages/dashboard/layout.tsx
import { Errored, type ParentProps } from "solid-js";

export default function Layout(props: ParentProps) {
  return (
    <Errored
      fallback={(error, reset) => (
        <div role="alert">
          <p>Something went wrong: {String(error().message ?? error())}</p>
          <button onClick={reset}>Try again</button>
        </div>
      )}
    >
      {props.children}
    </Errored>
  );
}
```

== Vue
```vue
<!-- Vue: pages/dashboard/layout.vue -->
<script setup lang="ts">
import { ref, onErrorCaptured } from "vue";

const error = ref<Error | null>(null);

onErrorCaptured((err) => {
  error.value = err as Error;
  return false; // stop the error from propagating further
});

const reset = () => (error.value = null);
</script>

<template>
  <div v-if="error" role="alert">
    <p>Something went wrong: {{ error.message }}</p>
    <button @click="reset">Try again</button>
  </div>
  <RouterView v-else />
</template>
```

== Svelte
```svelte
<!-- Svelte: pages/dashboard/layout.svelte -->
<script lang="ts">
  let { children } = $props();
</script>

<svelte:boundary>
  {@render children()}

  {#snippet failed(error, reset)}
    <div role="alert">
      <p>Something went wrong: {error instanceof Error ? error.message : String(error)}</p>
      <button onclick={reset}>Try again</button>
    </div>
  {/snippet}
</svelte:boundary>
```

== MDX
```tsx
// MDX: pages/dashboard/layout.mdx
import { useErrorBoundary } from "preact/hooks";
import type { ComponentChildren } from "preact";

// MDX pages render through Preact; wrap {props.children} in your layout with this.
export default function ErrorBoundary(props: { children: ComponentChildren }) {
  const [error, reset] = useErrorBoundary();
  if (error) {
    return (
      <div role="alert">
        <p>Something went wrong: {error instanceof Error ? error.message : String(error)}</p>
        <button onClick={reset}>Try again</button>
      </div>
    );
  }
  return props.children;
}
```
:::

A boundary catches errors thrown **during render**.
The two paths below are about getting each kind of failure onto that render path.

## Where Errors Surface

### TanStack Query

When a call runs inside `createQuery` / `useQuery`, TanStack catches the exception
and stores it in `query.error` - it does **not** throw during render by default, so no boundary fires.

Read `query.error` to handle it inline, or set `throwOnError` to escalate the error into the nearest boundary:

```ts
const query = createQuery(() => ({
  queryKey: ["user", id()],
  queryFn: () => fetchClients["users/[id]"].GET([id()]),
  throwOnError: true, // let the error boundary catch it instead of query.error
}));
```

Use `query.error` for inline, per-widget error UI; use `throwOnError` when a
failed load should hand off to the same layout-level boundary as everything else.

### Route loaders

A route loader - a route-name `load` calling its API GET client,
or a fetch call inside a function `load` in `index.ts` -
reaches the route's data-error channel in every framework.

If the route or an ancestor has an [`error.<ext>`](/frontend/validation/errors) file,
or the route falls back to the root `pages/error.*`, it renders the `FetchError` there.

Handle loader errors with the route-level error file, not with a `try/catch` inside the loader -
catching inside the loader hides the failure from the machinery designed to render it.

### Interactive fetches

A fetch call in a click or submit handler (including a TanStack mutation) runs outside render,
so a render boundary can't see it.

This is also the one place where an **error page is the wrong tool**:
it replaces the route - including the form the user was filling in -
instead of saying that the submit failed.

Catch the failure where the call is made and put the specific error where the user can act on it:
field-level messages from a `ValidationError` beside the inputs, or a toast for a request-level failure.
The form, its values, and the rest of the page stay in place.

```tsx
const submit = async (payload: { email: string; message: string }) => {
  try {
    await fetchClients["contact"].POST(payload);
  } catch (error) {
    if (error instanceof ValidationError) {
      setFieldErrors(error.errors);
      return;
    }
    toast.error("Could not send the form. Try again.");
  }
};
```

Read `mutation.error` for mutation state, or handle the call with a local `try/catch` as above.

## Defense in Depth

Client-side validation catches bad input before a request is sent,
but it is a UX convenience, not a security boundary.

The server always re-validates with the same schemas.
Treat client validation as fast feedback and the server's `ValidationError` response as the authority.
[Details&nbsp;›](/fetch/validation)
