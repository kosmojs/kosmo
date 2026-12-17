---
title: "Routing: Overview"
description: >-
    KosmoJS uses directory-based routing to map file system structure directly to URL paths.
    Folder names become path segments, and an index.ts in a folder defines the route.
head:
  - - meta
    - name: keywords
      content: >-
        directory-based routing, url mapping, api routes,
        page routes, route organization
---

With directory-based routing, folder names become URL path segments,
and an `index.ts` in a folder defines the route.
No separate routing configuration - your file structure is your route definition.

## How It Works

The same pattern applies to both API routes and client pages:

```
api/
  index/
    index.ts          -> /api
  users/
    index.ts          -> /api/users
    [id]/
      index.ts        -> /api/users/:id

pages/
  index/
    index.ts          -> /
    page.tsx
  users/
    index.ts          -> /users
    page.tsx
    [id]/
      index.ts        -> /users/:id
      page.tsx
```

The parallel structure between `api/` and `pages/` is intentional -
if you have a `/users/[id]` page, the corresponding `/api/users/[id]` endpoint is easy to find.

Every route lives in a folder, including the root - the base route uses a folder named `index`.
This consistency means no special cases: every route is a folder with an `index.ts` inside.

## Route File Requirements

API routes export a route definition (HTTP methods + handlers).
Page routes export a route definition too, and a sibling `page.*` file renders the page.

When you create a new route, you rarely write it from scratch -
it is automatically seeded with the correct boilerplate.

The folder-per-route pattern gives each route its own namespace for colocating related files -
utilities, types, tests - without cluttering parent directories.

## Nested Routes

Nesting works by nesting folders. `api/users/[id]/posts/index.ts` maps to `/api/users/:id/posts`,
and can go as deep as your domain requires. Each level can colocate its own helpers,
types, and tests without affecting siblings.

For client pages, nested routes support layout components that wrap child routes
with shared UI like navigation or headers.
[Details&nbsp;›](/frontend/routing)

## Native Routing Under the Hood

A fair question: with custom parameter syntax and `path-to-regexp` patterns,
is KosmoJS running its own router at runtime? It isn't.

`path-to-regexp` is used only at build time, to parse your directory structure into
route definitions. At runtime, those parsed routes are registered with each framework's
**native router** - exactly as you would register them by hand. Nothing sits between a
request and your framework's matching logic.

```
build time                          runtime
──────────                          ───────
directory structure                 native router registration
  api/users/[id]/index.ts    ->        Hono/H3/Koa router
  pages/users/[id]/index.ts  ->        React/Solid/Vue router
        │                                       │
        └── parsed via path-to-regexp ──────────┘
```

The payoff is that you keep the full, native routing of whatever framework you chose -
nothing is wrapped, shimmed, or reimplemented:

* **Backend** - Hono/H3/Koa router handles your routes natively.
* **Frontend** - React Router, Solid Router, and Vue Router each receive standard route definitions,
so nested layouts, lazy loading, route loaders, and navigation guards
all behave exactly as documented by those frameworks.

**KosmoJS is the chassis, not the engine.**

It gives every source folder the same consistent, directory-based way to define routes;
the runtime engine doing the actual routing is the framework you picked.
