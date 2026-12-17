---
title: Nested Layouts
description: >-
    Compose shared UI at any level of the route hierarchy using layout files.
    Navigation, sidebars, auth shells, and UI-only wrappers with no loaders or validation
    for React, SolidJS, Vue, Svelte and MDX applications.
head:
  - - meta
    - name: keywords
      content: >-
        nested layouts, layout components, route hierarchy, shared ui,
        react outlet, vue router view, solidjs children, svelte layouts, mdx layouts,
        layout data loading, kosmojs layouts
---

Layout files wrap groups of routes with shared UI - without duplicating
components across every page.

## Define a Layout

Create a `layout.tsx` (or `.vue` / `.svelte` / `.mdx`) in any folder under `pages/`,
and it automatically wraps every route in that folder and its subfolders.
Nest layouts by nesting folders.

```
pages/
  dashboard/
    layout.tsx         <- wraps all /dashboard/* pages
    settings/
      layout.tsx       <- wraps all /dashboard/settings/* pages
      profile/
        index.ts
        page.tsx       <- wrapped by both layouts
      index.ts
      page.tsx
    index.ts
    page.tsx
```

For `/dashboard/settings/profile`, the render order is:

```
app.tsx (global wrapper)
└── dashboard/layout.tsx
    └── dashboard/settings/layout.tsx
        └── dashboard/settings/profile/page.tsx
```

No configuration, no imports - the file system defines the hierarchy.

Child routes cannot escape parent layouts. Once a layout is established at a
folder level, all routes beneath it inherit it - keeping the UI hierarchy
predictable.

::: tip Looking for a layout that wraps every page?
That role belongs to the [app file](#global-layout-via-app-file),
not to a layout at the root of `pages/` - a root-level `pages/layout.*` is not picked up.
Layout files scope shared UI to a folder subtree; the app file wraps the whole app.
:::

## Layout File Naming

Only the lowercase form is recognized as a special file. `Layout.tsx`,
`LAYOUT.vue`, and other variations are treated as regular components.

| Framework | Recognized name |
|-----------|----------------|
| React / SolidJS | `layout.tsx` |
| Vue | `layout.vue` |
| Svelte | `layout.svelte` |
| MDX | `layout.mdx` |

Each source folder runs a single framework and ignores files belonging to
others: React/SolidJS folders ignore `.vue`/`.svelte` files, Vue folders ignore `.tsx`.

When you create a new layout file, KosmoJS seeds framework-appropriate boilerplate immediately.
Some editors may require a brief unfocus/refocus to load the seeded content.

To seed your own layouts for selected routes,
see [custom templates](/frontend/custom-templates#layout-tpl).

## Layout Implementation

Each framework renders child routes differently:

:::tabs key:frontend variant:code
== React
```tsx
// React: pages/dashboard/layout.tsx
import { Outlet } from "react-router";

export default function Layout() {
  return (
    <div className="dashboard">
      <nav>...</nav>
      <main>
        <Outlet />
      </main>
      <footer>...</footer>
    </div>
  );
}
```

== Solid
```tsx
// Solid: pages/dashboard/layout.tsx
import type { ParentComponent } from "solid-js";

const Layout: ParentComponent = (props) => {
  return (
    <div class="dashboard">
      <nav>...</nav>
      <main>
        {props.children}
      </main>
      <footer>...</footer>
    </div>
  );
};

export default Layout;
```

== Vue
```vue
<!-- Vue: pages/dashboard/layout.vue -->
<script setup lang="ts">
// layout-specific logic
</script>

<template>
  <div class="dashboard">
    <nav>...</nav>
    <main>
      <RouterView />
    </main>
    <footer>...</footer>
  </div>
</template>
```

== Svelte
```svelte
<!-- Svelte: pages/dashboard/layout.svelte -->
<script lang="ts">
let { children } = $props();
</script>

<div class="dashboard">
  <nav>...</nav>
  <main>
    {@render children()}
  </main>
  <footer>...</footer>
</div>
```

== MDX
```mdx
{/* MDX: pages/docs/layout.mdx */}
<nav>
  <a href="/">Home</a>
  <a href="/docs">Docs</a>
</nav>

<main>
  {props.children}
</main>

<footer>
  Built with KosmoJS
</footer>
```
:::

React renders child routes via `<Outlet />`. SolidJS and MDX use `props.children`,
Svelte renders `{@render children()}`, and Vue uses `<RouterView />`.

## Data Loading in Layouts

**Layouts are UI-only.** They do not define loaders, do not validate params or query,
and do not consume route loader data.

A layout can wrap multiple pages with different `index.ts` contracts,
so there is no single page contract or loader result it could own.

::: tip **Layouts stay mounted across param/query changes - by design**
A layout persists across navigation within its subtree.
Params and query changes re-run the validation and loader and re-render the page,
while the layout stays mounted.
:::

Attaching loader data to a layout would force that stable UI shell to re-render
and refetch on every param/query change - which is wrong.

**`useLoaderData()` is page-only.** If a layout deliberately needs to react to current params/query,
wire the framework's native `useParams` / location hooks directly -
that is an intentional escape hatch, not the loader/validation architecture.

> If some part of a layout should render based on a param or query,
move that part into the page - keep layouts lean and stable.

Loading data belongs to the page route's `index.ts`;
the page component reads it with `useLoaderData<RouteName>()`.
Keep `useLoaderData()` out of layouts - there is no page loader data for a layout to read.

Similarly, `useParams()` and `useSearchParams()` from `_/use` return the router's raw values in a layout,
not validated or coerced page values.

If a layout genuinely needs data, it may call a fetch client directly.
Prefer a presentational layout, with each page loading what it needs in its own `index.ts` loader;
shared UI state can live in components or props passed within the page tree.

Error files follow the same rule: they are UI layers that receive raw `params`
and `query` props, not page loader data.

## Global Layout via app File

The `app.{tsx,vue,svelte,mdx}` at the source folder root wraps every route - the right
place for truly global concerns like authentication checks, analytics tracking
or error boundaries.

```txt
front/
├── app.tsx              <- wraps everything
└── pages/
    ├── dashboard/
    │   └── layout.tsx
    └── index/
        ├── index.ts
        └── page.tsx
```

## Layout Hierarchy Example

For a deeply nested route like `/dashboard/settings/security`:

```txt
front/
├── app.tsx                        <- Level 1: global wrapper
└── pages/
    └── dashboard/
        ├── layout.tsx             <- Level 2: dashboard wrapper
        └── settings/
            ├── layout.tsx         <- Level 3: settings wrapper
            └── security/
                ├── layout.tsx     <- Level 4: security wrapper
                ├── index.ts       <- the route
                └── page.tsx       <- Level 5: page component
```

Renders as:

```
App
└── Dashboard Layout
    └── Settings Layout
        └── Security Layout
            └── Security Page
```

## Best Practices

- **Keep layouts focused.** Each layout handles concerns for its own scope -
dashboard navigation in the dashboard layout, not global auth state.
- **Keep layouts presentational.** Load data in each page route's `index.ts` loader
and read it with `useLoaderData()` in the page; never read route loader data in a layout or error page.
- **Use layouts for shared behavior.** Beyond UI structure, layouts suit shared logic:
permission checks, analytics, or subscription state scoped to a route group.
- **Avoid deep nesting without purpose.** Three or four levels is reasonable.
Beyond that, consider whether the hierarchy reflects genuine UI structure or accidental complexity.
- **Handle loading states explicitly.** Route loader data resolves before render in React,
Vue, Svelte and MDX; Solid's `useLoaderData` wraps `createAsync` and returns a reactive accessor,
so it still wants a `<Suspense>` fallback scoped to the data component.
[Data&nbsp;Loaders](/frontend/data-loaders#solidjs-and-suspense).

## Common Pitfalls

- **Case sensitivity.** Only `layout.{tsx,vue,svelte,mdx}` are recognized as layout files.
- **Framework file isolation.** `.vue`/`.svelte` files in a React/SolidJS/MDX folder are ignored,
and `.tsx/.mdx` files in a Vue/Svelte folder are ignored.
- **No layout opt-out.** Child routes always inherit parent layouts.
Routes that shouldn't share a layout belong in a different directory branch.
- **No page loader data in layouts.** `useLoaderData<RouteName>()` reads a page route's loader data
and belongs in the page component. Layouts and error files are UI-only;
a layout that truly needs data may call a fetch client directly.
