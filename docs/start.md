---
title: Quick Start
description: >-
    Get a KosmoJS project running in under five minutes.
head:
  - - meta
    - name: keywords
      content: vite setup, kosmojs quickstart, create kosmo, typescript api
---

Zero to a working route in under five minutes.

<!-- [![asciicast](https://asciinema.org/a/968086.svg)](https://asciinema.org/a/968086) -->

## Create a Project

:::tabs key:pm variant:code
== npm
```sh
npm create kosmo
```

== pnpm
```sh
pnpm create kosmo
```

== yarn
```sh
yarn create kosmo
```
:::

A short interactive setup walks you through the choices that matter:
the name, the frontend and the backend you want to build with, and whether to add a sidecar.
Everything else starts with sensible defaults.

Pick whatever feels familiar - nothing here is set in stone,
and any folder you add later can make entirely different choices.

Use `.` to bootstrap in the current directory:

```sh
npm create kosmo .
```

---

After bootstrap, `cd` into freshly created project (unless bootstrapped in the current folder):

```sh
cd ./demo
```

#### Install Dependencies

:::tabs key:pm variant:code
== npm
```sh
npm install
```

== pnpm
```sh
pnpm install
```

== yarn
```sh
yarn install
```
:::

The scaffold is complete, everything comes filled in,
including a default index page and, with a backend, a default index route.
The routes you add next sit alongside them.

## Start the dev server

The dev server watches your routes and recomputes as you work -
and seeds starter code into any route or page file you create empty:

:::tabs key:pm variant:code
== npm
```sh
npm run dev
```

== pnpm
```sh
pnpm dev
```

== yarn
```sh
yarn dev
```
:::

Your app is now running at `http://localhost:4556`, serving the default index page.

## Create a route

Create the file `api/users/[id]/index.ts` - KosmoJS detects it
and seeds starter code automatically.

Replace the seeded content with something real:

:::tabs key:backend variant:code
== Hono
```ts
// Hono: api/users/[id]/index.ts
import { defineRoute } from "_/api";
import type { User } from "@/types";

export default defineRoute<"users/[id]">(({ GET }) => [
  GET<{
    response: [200, "json", User];
  }>(
    async (ctx) => {
      const { id } = ctx.req.param();
      return ctx.json({ id, name: "Jane Smith", email: "jane@example.com" });
    },
  ),
]);
```

== H3
```ts
// H3: api/users/[id]/index.ts
import { defineRoute } from "_/api";
import type { User } from "@/types";

export default defineRoute<"users/[id]">(({ GET }) => [
  GET<{
    response: [200, "json", User];
  }>(
    async (ctx) => {
      const { id } = ctx.context.params;
      return { id, name: "Jane Smith", email: "jane@example.com" };
    },
  ),
]);
```

== Koa
```ts
// Koa: api/users/[id]/index.ts
import { defineRoute } from "_/api";
import type { User } from "@/types";

export default defineRoute<"users/[id]">(({ GET }) => [
  GET<{
    response: [200, "json", User];
  }>(
    async (ctx) => {
      const { id } = ctx.params;
      ctx.body = { id, name: "Jane Smith", email: "jane@example.com" };
    },
  ),
]);
```

== @/types.ts
```ts
export type User = {
  id: number;
  name: string;
  email: VRefine<string, { format: "email" }>;
};
```
:::

Visit `http://localhost:4556/api/users/123`. You should see JSON.

## Create a page

With the dev server still running, create an empty `pages/users/[id]/index.ts`.

KosmoJS seeds it with the route definition,
and seeds a placeholder component next to it in `page.tsx` (or `.vue` / `.svelte` / `.mdx`) -
replace the route file with its loader and the page file with the component that renders the loaded data.

The loader is defined once, the same way in every framework,
in the route's `index.ts` using `defineRoute`'s `load` option:

```ts
// pages/users/[id]/index.ts
import { defineRoute } from "_/pages";

export default defineRoute<"users/[id]">({
  load: "users/[id]",
});
```

Naming the API route wires its GET client automatically:
validated page params and query are forwarded,
and the result type comes from the API route's declared response.

For custom logic, pass a function to `load` instead.

The page reads the typed loader result with `useLoaderData` from `_/use`:

:::tabs key:frontend variant:code
== React
```tsx
// React: pages/users/[id]/page.tsx
import { useLoaderData } from "_/use";

export default function UserPage() {
  const user = useLoaderData<"users/[id]">();
  return <div><h1>{user.name}</h1><p>{user.email}</p></div>;
}
```

== Solid
```tsx
// Solid: pages/users/[id]/page.tsx
import { Suspense } from "solid-js";
import { useLoaderData } from "_/use";

export default function UserPage() {
  // Solid's hook returns a reactive accessor
  const user = useLoaderData<"users/[id]">();

  return (
    <Suspense fallback={<div>Loading...</div>}>
      <div><h1>{user()?.name}</h1><p>{user()?.email}</p></div>
    </Suspense>
  );
}
```

== Vue
```vue
<!-- Vue: pages/users/[id]/page.vue -->
<script setup lang="ts">
import { useLoaderData } from "_/use";

const user = useLoaderData<"users/[id]">();
</script>

<template>
  <div><h1>{{ user.name }}</h1><p>{{ user.email }}</p></div>
</template>
```

== Svelte
```svelte
<!-- Svelte: pages/users/[id]/page.svelte -->
<script lang="ts">
import { useLoaderData } from "_/use";

const user = useLoaderData<"users/[id]">();
</script>

<div><h1>{user.name}</h1><p>{user.email}</p></div>
```

== MDX
```mdx
{/* MDX: pages/users/[id]/page.mdx */}
import { useLoaderData } from "_/use";

export const UserPage = () => {
  const user = useLoaderData();
  return <div><h1>{user.name}</h1><p>{user.email}</p></div>;
};

<UserPage />
```
:::

Visit `http://localhost:4556/users/123`. Your page renders with data from the API.

The route loader and `useLoaderData` are typed from the API route -
`user.name` and `user.email` autocomplete in your editor,
and parameters are validated before the loader runs and before the request leaves the browser.

The route-name `load` is checked at compile time:
the API route must expose GET and match the page's params and query contract.

## What just happened

Your folder structure became your routes:

```
api/users/[id]/index.ts     ->  /api/users/:id
pages/users/[id]/index.ts   ->  /users/:id
```

`[id]` is a required parameter. `{id}` makes it optional. `{...path}` matches any depth.
The parallel structure between `api/` and `pages/` is intentional -
API endpoints and their corresponding pages are always easy to find.

The fetch client is derived automatically from your API route definition.
Change the API types, and the client updates with them - no manual sync.

---

That's the foundation. From here:

- [Tutorial](/tutorial) - validation, middleware, fetch clients, pages, SSR
- [Project Structure](/essentials/project-structure) - what lives where, and what `#/` `@/` `_/` mean
- [Configuration](/essentials/config) - every `kosmo.config.ts` option
- [CLI](/cli/intro) - every command and flag, interactive and non-interactive
- [Routing](/routing/intro) - parameters, mixed segments, power syntax
- [Framework Support](/essentials/frameworks) - what each framework does and doesn't support
- [Features](/features) - everything KosmoJS provides, at a glance
