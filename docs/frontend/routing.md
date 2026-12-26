---
title: Frontend Routing
description: >-
    How pages are routed in KosmoJS - folders become URLs, page and layout files become nested routes,
    and the framework's own router does the matching.
    Params, layouts, lazy loading, data loading and typed navigation for React, Solid, Vue, Svelte and MDX.
head:
  - - meta
    - name: keywords
      content: >-
        react routing, solidjs routing, vue routing, svelte routing, mdx routing,
        lazy components, route loader integration, useLoaderData, route parameters,
        code splitting, dynamic imports, nested routes, layout components,
        route hierarchy, outlet pattern, router view, kosmojs routing
---

On the frontend, a route is a folder with an **`index.ts`** in it,
rendered by the **page component** next to it,
and optionally wrapped in **layouts** inherited from the folders above it.

You never register any of it. The dev server watches `pages/` dir,
and as routes are created, renamed or deleted,
a matching route configuration is written into `var/lib/` for your framework's router to consume.

This page covers the frontend specifics. The shared fundamentals are in
<span class="text-nowrap">[Directory-Based Routing](/routing/intro)</span>,
and the parameter syntax is in [Parameters](/routing/params).
For how API routes are resolved, see <span class="text-nowrap">[Backend Routing](/backend/routing)</span>.

## One folder, one route

~~~txt
pages/
├── index/
│   ├── index.ts              ->  /
│   └── page.tsx
├── users/
│   ├── index.ts              ->  /users
│   ├── page.tsx
│   ├── types.ts              ->  helper, not a route
│   └── [id]/
│       ├── index.ts          ->  /users/:id
│       └── page.tsx
├── dashboard/
│   ├── layout.tsx            ->  wraps /dashboard and everything below
│   ├── index.ts              ->  /dashboard
│   ├── page.tsx
│   └── settings/
│       ├── layout.tsx        ->  wraps /dashboard/settings and below
│       ├── index.ts          ->  /dashboard/settings
│       └── page.tsx
└── docs/
    └── {...path}/
        ├── index.ts          ->  /docs/*
        └── page.tsx
~~~

Four filenames carry meaning inside `pages/`:

| File | Role |
|---|---|
| `index.ts` | Defines the route. Its folder path is the URL. Also declares params/query validation and, optionally, the route's loader. |
| `page.<ext>` | Renders the route. |
| `layout.<ext>` | Wraps this folder's route and everything beneath it. |
| `error.<ext>` | Renders operational failures for this route and its descendants. At the root of `pages/`, the default error file also renders unmatched URLs as a 404 and covers routes without a nearer one. |

Only `index.ts` makes a route. `page.*`, `layout.*` and `error.*` are its assets:
delete the `index.ts` and the folder is no longer a route, whatever else is in it.

Everything else in a route folder - components, styles, types, tests - is yours.
It is never scanned and never mistaken for a route.

`index.ts` is plain TypeScript in every framework,
and it declares the whole route - its URL, params/query contract and optional loader:

```ts [pages/users/[id]/index.ts]
import { defineRoute } from "_/pages";

export default defineRoute<"users/[id]", [number], {
  tab?: "profile" | "posts";
}>({
  load: "users/[id]",
});
```

A route-name `load` points at a matching GET API route;
a function `load({ params, query, signal })` handles custom loading logic.

The page file is UI only - it never exports a loader or schema.

[Data&nbsp;loaders&nbsp;›](/frontend/data-loaders) ·
[Frontend&nbsp;validation&nbsp;›](/frontend/validation/intro) ·
[Error&nbsp;files&nbsp;›](/frontend/validation/errors)

The page and layout extensions depend on the framework the source folder runs.

| | React | Solid | Vue | Svelte | MDX |
|---|---|---|---|---|---|
| Page | `page.tsx` | `page.tsx` | `page.vue` | `page.svelte` | `page.mdx` |
| Layout | `layout.tsx` | `layout.tsx` | `layout.vue` | `layout.svelte` | `layout.mdx` |
| Error | `error.tsx` | `error.tsx` | `error.vue` | `error.svelte` | `error.mdx` |

A folder ignores other frameworks' files: a Vue folder skips `.tsx`, a React folder skips `.vue` and `.svelte`.
<span class="text-nowrap">[Full support matrix ›](/essentials/frameworks#frontends)</span>

## The URL prefix

The folder path is only half of the URL. The other half is `frontend.base` from the source folder's config:

```txt
page URL = join(frontend.base, pagePath)
```

```ts [kosmo.config.ts]
export default defineConfig({
  frontend: {
    stack: "react",
    base: "/admin",
  },
});
```

`frontend.base` is a **full path**, independent of `backend.base`.
When several source folders share one server, requests are dispatched by prefix, longest first -
a folder at `base: "/"` catches only what no other folder claims.

## Pages are components

A page default-exports a component. Write it as a **named function**:

```tsx [pages/users/page.tsx]
export default function UserPage() {
  return <h1>User</h1>;
}
```

An anonymous arrow (`export default () => ...`) may break Vite's HMR.

You rarely write either file from scratch: create an **empty** `index.ts`
and the dev server seeds it, along with a page file holding the correct boilerplate.
An empty page file is seeded the same way.
To control what gets seeded, use <span class="text-nowrap">[custom templates](/frontend/custom-templates)</span>.

## Parameters

The three syntaxes - required `[id]`, optional `{id}`, splat `{...path}` - are the same as on the backend:

| Syntax | Example | Matches |
|---|---|---|
| `[id]` | `pages/users/[id]/` | `/users/123` |
| `{id}` | `pages/users/{id}/` | `/users` and `/users/123` |
| `{...path}` | `pages/docs/{...path}/` | `/docs/any/depth` |

What differs is how a component **reads** them.
Every frontend engine provides the unified `useParams()` and `useSearchParams()` from [`_/use`](/frontend/hooks) -
they return `[getter, setter]` tuples: the getter coerces the values the page loader already validated from `index.ts`,
and the setter navigates to the same route with updated params or query values.

::: details Except for layouts
A layout can wrap multiple pages with different contracts,
so it has no single page contract to validate or coerce.
There, the hooks return the router's raw values.
Every frontend engine provides `useRoute()` from `_/use`,
so `useRoute().params` gives declared-name raw params on any framework;
React Router's own `useParams()` uses `params["*"]` for splats.
:::

Each framework's own router hooks remain available when raw values are wanted.

| | Validated params | Raw router params |
|---|---|---|
| React | `useParams()` from `_/use` | `useRoute().params` from `_/use` / `useParams()` from `react-router` |
| SolidJS | `useParams()` from `_/use` | `useRoute().params` from `_/use` / `useParams()` from `@solidjs/router` |
| Vue | `useParams()` from `_/use` | `useRoute().params` from `_/use` / `vue-router` |
| Svelte, MDX | `useParams()` from `_/use` | `useRoute().params` from `_/use` |
[Details&nbsp;›](/frontend/hooks#useparams)

### Matching rules

* **Static beats dynamic.** `users/me` wins over `users/[id]` for `/users/me`.
* **Optional parameters must not be followed by required ones.**
`users/{section}/{subsection}` is fine; `users/{optional}/[required]` is not.
* **A whole-segment splat must be last.** `docs/{...path}` cannot be followed by
another segment; a splat inside a mixed segment, such as `blog/{...path}.html`,
can carry a suffix and later segments.
* **An optional segment before a static one can swallow it.** With `properties/{city}/filters`,
`/properties/filters` binds `{city}` to `"filters"` and 404s.
Add an explicit static sibling (`properties/filters/index.ts`) and static priority resolves it.
* **A sibling route makes `[id]` effectively optional.**
With both `careers/index.ts` and `careers/[jobId]/index.ts`,
there is already a fallback for `/careers`, so `{jobId}` and `[jobId]` behave the same.

[Details&nbsp;›](/routing/params#watch-out-for-ambiguous-paths)

### Keep frontend routes simple

Mixed segments (`files/[name].[ext]`) and power syntax are backend-friendly, but frontend routers differ:

| | React | SolidJS | Vue | Svelte | MDX |
|---|---|---|---|---|---|
| Mixed segments | ⚠️ `.ext` suffix only | ❌ | ✅ | ✅ | ✅ |
| Power syntax | ❌ | ❌ | ❌ | ❌ | ❌ |

The practical rule: stay with plain syntaxes on pages, and use mixed segments on the API side.

[Support matrix ›](/essentials/frameworks#routing-syntax-support)

## Layouts

Layouts wrap groups of pages with shared UI - navigation, sidebars, auth shells - at any level of the hierarchy.
A request to `/dashboard/settings` renders, outermost first:

```txt
app.tsx                                (global wrapper)
  pages/dashboard/layout.tsx
    pages/dashboard/settings/layout.tsx
      pages/dashboard/settings/page.tsx
```

Layouts stack outward-in and cannot be escaped by child routes.
Moving a folder moves the layouts it inherits with it - the structure is the wiring.

A `layout.*` at the root of `pages/` is not picked up: the global wrapper is the source folder's `app.*` file.
[Details&nbsp;›](/frontend/layouts#global-layout-via-app-file)

A layout renders its children with whatever the framework uses for it:

| | React | Solid | Vue | Svelte | MDX |
|---|---|---|---|---|---|
| Renders children with | `<Outlet/>` | `props.children` | `<RouterView/>` | `{@render children()}` | `props.children` |

[More on layouts ›](/frontend/layouts)

## Lazy loading

All page components are lazy-loaded by default. Route code stays out of the initial bundle
and is fetched when a user navigates to that path, so users download only the routes they visit.
There is nothing to configure.

## Data loading on navigation

Every frontend engine provides a route loader the same way -
with `defineRoute`'s `load` option in `index.ts` -
and reads its typed result with `useLoaderData` from `_/use`.
`load` can name a compatible GET API route or be a function.

Data is requested on navigation intent rather than after the component mounts:

```ts [pages/users/[id]/index.ts]
export default defineRoute<"users/[id]", [number]>({
  load: "users/[id]",
});
```

```tsx [pages/users/[id]/page.tsx]
import { useLoaderData } from "_/use";

export default function Page() {
  const user = useLoaderData<"users/[id]">();
  return <h1>{user.name}</h1>;
}
```

| | Where the loader lives | Read it with | Notes |
|---|---|---|---|
| React | route `index.ts` | `useLoaderData` from `_/use` | Runs on initial load, link hover and navigation start |
| Solid | route `index.ts` | `useLoaderData` from `_/use` | Returns a reactive accessor; needs `<Loading>` |
| Vue | route `index.ts` | `useLoaderData` from `_/use` | Runs in a navigation guard, before render |
| Svelte | route `index.ts` | `useLoaderData` from `_/use` | Readable in markup; works the same as every other framework |
| MDX | route `index.ts` | `useLoaderData` from `_/use` | Runs before render; `.mdx` calls it untyped |

Loader results are serialized during SSR and reused on hydration,
so a request made on the server is not repeated on the client.
[Details&nbsp;›](/frontend/data-loaders)

## Navigating between routes

Plain anchors work, but the typed `Link` component knows your routes.
It takes the route name, then params in path order, plus an optional `query`:

```tsx
<Link to={["users/[id]", 123]} query={{ tab: "posts" }}>Profile</Link>
```

TypeScript enforces the route name and param types, so renaming a route folder surfaces an error
at every stale `Link` - the same refactor-as-a-checklist property the backend
[route&nbsp;name](/backend/routing#the-route-name) gives you.

[Details&nbsp;›](/frontend/navigation)

## Routes are derived, and native

There is no central route tree to register or maintain - no `routeTree.gen.ts`, no route config object to keep in sync.
Definitions are written into `var/lib/<folder>/`, and you reach them only through `createRoutes()` in your entry file,
which the seeded boilerplate already wires up.

* **React, Solid, Vue** - a plain, framework-native route definition, the same object you would have written by hand.
* **Svelte, MDX** - there is no third-party router, so KosmoJS supplies the matcher and emits its own `RawRoute` shape.

Because the output is native, everything your router documents keeps working:
lazy loading, nested layouts, navigation guards, route loaders, error elements.

`path-to-regexp` runs only at build time;
at runtime the routes are registered with the framework's own router.
[Details&nbsp;›](/routing/intro#native-routing-under-the-hood)

## Quick reference

| You want | You write |
|---|---|
| A page at `/orders` | `pages/orders/index.ts`, rendered by `pages/orders/page.tsx` (extension per framework) |
| The root page `/` | `pages/index/index.ts` and `pages/index/page.tsx` |
| A required / optional / catch-all segment | `[id]` / `{id}` / `{...path}` |
| Shared UI for a section | A `layout.<ext>` in that section's folder |
| Data before render | `load` inside the route's `defineRoute` options in `index.ts` |
| A typed link | `<Link to={["users/[id]", 123]} />` |
| A helper next to a page | Any file other than `index.ts` / `page.<ext>` / `layout.<ext>` |
