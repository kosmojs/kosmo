---
title: MDX Content
description: >-
    Create content-focused source folders with MDX - static HTML rendering with Preact,
    nested layouts, frontmatter-driven head injection, typed Link component.
head:
  - - meta
    - name: keywords
      content: >-
        mdx content, static site, preact ssr, markdown components, frontmatter,
        nested layouts, static generation, ssg, content site, documentation site
---

MDX source folders are purpose-built for content: documentation, blogs,
marketing pages, and any site where prose matters more than interactivity.

Pages are authored in MDX (Markdown with JSX), rendered to static HTML on the server with Preact,
and delivered with minimal client-side JavaScript by default.

## Enabling MDX

MDX is enabled automatically when you create a source folder and select MDX as the framework.
To add it to an existing folder:

```ts [kosmo.config.ts]
import { defineConfig } from "@kosmojs/dev";

export default defineConfig({
  frontend: {
    stack: "mdx",
    base: "/docs",
    ssr: true,
    ssg: true,
  },
});
```

## Writing Pages

A page is the `page.mdx` file of a route folder in your `pages/` directory,
next to the `index.ts` that declares the route.

Only `page.mdx` is seeded and taken as the page file; a `page.md` is ignored.
Standard markdown syntax works alongside JSX components:

```mdx [pages/blog/page.mdx]
---
title: Blog
description: Latest posts and updates.
---

import Alert from "./Alert.tsx"

# Welcome to the Blog

Regular markdown works as expected - **bold**, *italic*, `code`,
[links](/about), and everything else.

<Alert type="info">
  JSX components work inline with markdown content.
</Alert>

## Recent Posts

- First post about KosmoJS
- Getting started with MDX
```

Frontmatter is defined in YAML between `---` fences.
It drives `<head>` injection and is accessible in pages and layouts via
`useFrontmatter()` (or `useRoute().frontmatter`).

## Using Components

Import Preact components directly into MDX files. TypeScript, props, hooks -
everything works in the `.tsx` file. The MDX file stays focused on content:

:::tabs variant:code
== pages/blog/Alert.tsx
```tsx
// pages/blog/Alert.tsx
import type { JSX } from "preact";

export default function Alert(props: {
  type: "info" | "warning" | "error";
  children: JSX.Element;
}) {
  return (
    <div class={`alert alert-${props.type}`}>
      {props.children}
    </div>
  );
}
```

== pages/blog/page.mdx
```mdx
{/* pages/blog/page.mdx */}
import Alert from "./Alert.tsx"

<Alert type="warning">
  Keep TypeScript in `.tsx` files - MDX only supports plain JavaScript.
</Alert>
```
:::

### Global Component Overrides

Every markdown element (`# heading`, `` `code` ``, `[link](url)`) compiles to
a JSX call. Override any of them globally via the component map in
`components/mdx.ts`:

```tsx [components/mdx.ts]
import Link from "./Link";

export const components = {
  Link,

  // custom heading with anchor links
  h1: (props) => (
    <h1 id={props.children?.toString().toLowerCase().replace(/\s+/g, "-")}>
      {props.children}
    </h1>
  ),

  // syntax-highlighted code blocks
  pre: (props) => <pre class="code-block" {...props} />,
};
```

These overrides apply to all MDX pages via the `MDXProvider`.
Individual pages can still import and use additional components directly.

## Layouts

Layouts work identically to other frameworks -
a `layout.mdx` file wraps all pages and nested layouts within its folder:

```txt
pages/
├── index/
│   ├── index.ts
│   └── page.mdx          <- wrapped by root layout
├── docs/
│   ├── layout.mdx        <- wraps all docs/* pages
│   ├── links/
│   │   ├── index.ts
│   │   └── page.mdx      <- wrapped by root + docs layout
│   └── guide/
│       ├── layout.mdx    <- wraps all docs/guide/* pages
│       └── setup/
│           ├── index.ts
│           └── page.mdx  <- wrapped by root + docs + guide layout
```

For `/docs/guide/setup` the render order is:

```
app.mdx (root layout)
└── pages/docs/layout.mdx
    └── pages/docs/guide/layout.mdx
        └── pages/docs/guide/setup/page.mdx
```

### Writing Layouts

Layouts receive the wrapped content as `props.children`. Everything else -
the page's frontmatter, loader data - is read with hooks, so `props` carries
only what a layout composes around:

```mdx [pages/docs/layout.mdx]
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

Access the page's frontmatter with `useFrontmatter()` for dynamic head content
or conditional rendering:

```mdx [pages/docs/layout.mdx]
import { useFrontmatter } from "_/use";

export const Header = () => {
  const frontmatter = useFrontmatter();
  return frontmatter.title ? (
    <header>
      <h1>{frontmatter.title}</h1>
    </header>
  ) : null;
};

<div class="page-wrapper">
  <Header />
  {props.children}
</div>
```

Layouts must be `.mdx` files - `.md` files cannot render `{props.children}`.

### Global Layout via app.mdx

`app.mdx` at the source folder root wraps every page - the right place
for truly global concerns like site-wide navigation, footer, or
analytics scripts:

```txt
src/content/
├── app.mdx              <- wraps everything
└── pages/
    ├── layout.mdx
    └── index/
        ├── index.ts
        └── page.mdx
```

## Route Parameters

MDX pages support the same parameter syntax as other source folders:

```txt
pages/
  blog/
    post/
      [slug]/
        index.ts        -> /blog/post/:slug
        page.mdx
    {category}/
      index.ts          -> /blog/:category (optional)
      page.mdx
      {tag}/
        index.ts        -> /blog/:category/:tag (both optional)
        page.mdx
```

Access parameters inside a component using `useParams()` from `_/use`.
`.mdx` is not TypeScript, so it takes no type argument and the params come back untyped -
move anything that needs the typed form into a `.tsx` component and import it:

```mdx [pages/blog/post/[slug]/page.mdx]
import { useParams } from "_/use";

export const Post = () => {
  const { slug } = useParams();
  return <p>Reading: {slug}</p>;
};

# Blog post

<Post />
```

Optional parameters come back possibly-undefined,
and a splat parameter comes back as an array of segments or undefined:

```mdx [pages/blog/{category}/{tag}/page.mdx]
import { useParams } from "_/use";

export const Filters = () => {
  const { category, tag } = useParams();
  return <p>{category ?? "all"} / {tag ?? "all"}</p>;
};

<Filters />
```

Note the call sits **inside a component**, not at module scope - see the warning below.

`useRoute()` provides the full route context including name, params, frontmatter, and loader data:

```tsx
import { useRoute } from "_/use";

export default function Breadcrumb() {
  const { name, params, frontmatter } = useRoute();
  return <nav>...</nav>;
}
```

> **Important:** hooks must be called inside a component's render function,
> not at module scope. `export const params = useParams()` in an MDX file
> runs on import and will fail.

## Data Fetching

The loader lives in the route's `index.ts`, exactly as in every other framework.

MDX files don't export loaders; `page.mdx` only reads the result with `useLoaderData()`.

```ts [pages/users/index.ts]
import { defineRoute } from "_/pages";
import f from "_/fetch";

const { GET } = f["users"];

export default defineRoute<"users", [], {}, { msg: string }>({
  loader() {
    return GET();
  },
});
```

```mdx [pages/users/page.mdx]
import { useLoaderData } from "_/use";

export const Message = () => {
  const data = useLoaderData();
  return <p>The message is: {data.msg}</p>;
};

# Welcome

<Message />
```

`loader` runs before the page renders, on both the server and the client,
and fetches through the same client used elsewhere in the project,
so a request made during SSR is captured and replayed on hydration instead of firing twice.

### Loaders with Route Parameters

Because the loader is in `index.ts`, it receives the route's validated,
typed params and query directly in its context - no hooks and no route object reconstruction:

```ts [pages/blog/[slug]/index.ts]
import { defineRoute } from "_/pages";
import f from "_/fetch";

const { GET } = f["blog/[slug]"];

export default defineRoute<"blog/[slug]", [], {}, { title: string }>({
  loader({ params }) {
    return GET([params.slug]);
  },
});
```

```mdx [pages/blog/[slug]/page.mdx]
import { useLoaderData } from "_/use";

export const Title = () => {
  const data = useLoaderData();
  return <h1>{data.title}</h1>;
};

<Title />
```

The `params` map in `index.ts` is typed and positional;
pass `params.slug` straight to a parameterized endpoint or use the whole `params` object.
No `paramsEntries` object or hook comes into it.

> **Important:** Hooks like `useParams()` and `useLoaderData()` run only during component render.
The loader runs before the component tree exists and lives in `index.ts`,
so it uses the loader context (`params`, `query`, `signal`) instead.

## Navigation with `Link`

There is `Link` component at `components/Link.tsx` for your convenience:

```mdx
import Link from "@/components/Link"

Navigate to the <Link to={["blog/[slug]", "hello-world"]}>first post</Link>
or go <Link to={["index"]}>home</Link>.
```

The `to` prop accepts the same tuple as other frameworks - route name followed by parameters.
`Link.tsx` is type-checked, but the call site in an `.mdx` page is not,
so a wrong route name or a missing parameter surfaces at runtime rather than at build time.
Wrap navigation in a `.tsx` component where that matters.

> **Tip:** When `Link` is enabled in `components/mdx.ts` (the default),
> it can be used in pages without import - it is a global component provided via `MDXProvider`.

`Link` renders a plain `<a>`, and KosmoJS navigates it client-side:
layouts stay mounted, and only the page renders anew.
Markdown links like `[about](/about)` compile to the same `<a>`, so they navigate client-side too.
[Details&nbsp;›](/frontend/link-navigation#client-side-navigation)

## Frontmatter & Head Injection

Frontmatter drives `<head>` content automatically. The SSR server reads
`title`, `description`, and the `head` array from frontmatter and injects
them into the HTML template:

```mdx
---
title: Getting Started
description: Set up your first MDX source folder.
head:
  - - meta
    - name: keywords
      content: mdx, kosmojs, getting started
  - - link
    - rel: canonical
      href: https://kosmojs.dev/docs/getting-started
---
```

Produces:

```html
<head>
  <title>Getting Started</title>
  <meta name="description" content="Set up your first MDX source folder.">
  <meta name="keywords" content="mdx, kosmojs, getting started">
  <link rel="canonical" href="https://kosmojs.dev/docs/getting-started">
</head>
```

This follows the same convention used by VitePress - no new syntax to learn.

## Application Structure

MDX folders get the same seeded foundation files as other frameworks,
keeping project structure consistent:

```txt
src/content/
├── app.mdx                <- global layout
├── router.ts              <- routes wired into the native router
├── index.html             <- HTML shell with placeholders
├── components/
│   ├── Link.tsx           <- navigation component
│   └── mdx.ts             <- MDXProvider component overrides
├── entry/
│   ├── client.ts          <- minimal client entry
│   └── server.ts          <- SSR rendering with Preact
└── pages/
    └── **/                <- index.ts route contract (loader, params/query) + page.mdx content
```

### Router Configuration

`router.ts` follows the same `routerFactory` pattern as every other framework -
the only MDX-specific part is the `components` map handed to `createRouters` alongside the app,
so the MDXProvider overrides apply to every page.

```ts [router.ts]
import routerFactory, { createRouters } from "_/router";

import app from "./app.mdx";
import { components } from "./components/mdx"

export default routerFactory((routes) => {
  const { clientRouter, serverRouter } = createRouters(routes, { app, components });
  return {
    clientRouter() {
      return clientRouter()
    },
    serverRouter(url) {
      return serverRouter(url)
    },
  };
});
```

### Client/Server Entry

Both client and server entries follow the same `renderFactory` pattern as React/Solid/Vue.
- Client entry either renders the whole page on dev or hydrates the rendered SSR page.
- Server entry factory returns `renderToString` with `{ head, html }`. MDX renders
  static content, so it implements only `renderToString` - it is the one framework
  that omits `renderToStream`.

:::tabs variant:code
== entry/client.ts
```ts
// entry/client.ts
import renderFactory, {
  createRoutes,
  hydrate,
  mount,
} from "_/entry/client";

import routerFactory from "../router";

const routes = createRoutes();
const { clientRouter } = routerFactory(routes);

const root = document.getElementById("app");

if (root) {
  renderFactory(() => {
    return {
      hydrate() {
        return hydrate(() => clientRouter(), root);
      },
      mount() {
        return mount(() => clientRouter(), root);
      },
    };
  });
} else {
  console.error("❌ Root element not found!");
}

```

== entry/server.ts
```ts
// entry/server.ts
import renderFactory, {
  createRoutes,
  renderToString,
  // no renderToStream on MDX folders
} from "_/entry/server";

import routerFactory from "../router";

const routes = createRoutes();

const { serverRouter } = routerFactory(routes);

export default renderFactory(() => {
  return {
    async renderToString(url, { assets }) {
      return renderToString(
        () => serverRouter(url),
        { headerTags: assets.map(({ tag }) => tag) },
      );
    },
  };
});
```
:::

## When to Use MDX vs Frameworks

| Use Case | MDX | React / SolidJS / Vue |
|---|---|---|
| Documentation sites | ✅ | ❌ Overkill |
| Marketing / landing pages | ✅ | ❌ Overkill |
| Blog with static content | ✅ | ❌ Overkill |
| Interactive dashboards | ❌ | ✅ |
| Apps with client-side state | ❌ | ✅ |
| Forms with real-time validation | ❌ | ✅ |

The rule is simple: if the source folder is primarily content with occasional
interactive components, use MDX. If it is primarily interactive
with occasional content, use React/Vue/Solid.

## Common Pitfalls

- **No TypeScript in MDX.** Keep typed code in `.tsx` files and import into MDX.
MDX only supports plain JavaScript expressions.
- **Hooks at module scope.** `export const x = useHook()` runs on import, not during render.
Always call hooks inside component functions.
- **Loaders are not exported from MDX.** The loader lives in the sibling `index.ts`
and receives validated `params`, `query` and `signal` through its context - never hooks.
- **Curly braces in prose.** `{...spread}` in markdown text is parsed as a JSX expression.
Use backticks for code containing curly braces: `` `{...spread}` ``.
- **Layouts must be `.mdx`.** Plain `.md` files cannot render `{props.children}`
and will not work as layouts.
