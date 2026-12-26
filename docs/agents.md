---
title: Notes for LLM Agents
description: >-
    What an LLM agent must check before emitting KosmoJS code - which framework the folder runs,
    who writes the boilerplate, the three validation mistakes that typecheck but fail at runtime,
    middleware placement, and why the dev server never shows the SSR path.
head:
  - - meta
    - name: keywords
      content: >-
        llm agent, ai coding agent, kosmojs for agents, codegen rules, agent checklist,
        silent validation failure, builtin type collision, literal brackets, boilerplate seeding,
        llms.txt, llms-full.txt, cursor, copilot, claude code
---

This page is for **LLM agents** writing KosmoJS code -
and for anyone who wants the failure modes in one place.
The conventions here are dense, and most of them fail *silently*: the code typechecks, the server starts, and the wrong thing happens at runtime.

::: tip Prefer the source over memory
Fetch **`https://kosmojs.dev/llms-full.txt`** before relying on recall for details.
:::

## Orient before writing

A source folder is a self-contained app, and almost every convention depends on which frameworks it runs.
Read `src/<folder>/kosmo.config.ts` first - the `frontend` and `backend` blocks are the answer:

| Question | Where to look |
|---|---|
| Which backend? | `backend.stack` - `"hono"` / `"h3"` / `"koa"`. No `backend` block -> frontend-only folder, no `api/` directory. |
| Which frontend? | `frontend.stack` - `"react"` / `"solid"` / `"vue"` / `"svelte"` / `"mdx"`, or the page file extensions. No `frontend` block -> backend-only folder, no `pages/`. |
| SSR? SSG? | `frontend.ssr` / `frontend.ssg`. |
| Where does it serve from? | `frontend.base` and `backend.base` - both full paths, not joined. |

The frontend answer decides more than syntax - data preload, child rendering, layout filenames,
`jsxImportSource` and mixed-segment support all differ per framework.

Consult the [support matrix](/essentials/frameworks) rather than guessing from one example.

### Route or page?

A route is the `index.ts` of a folder, in `api/` and in `pages/` alike.

An API route default-exports `defineRoute(...)` from `_/api`, returning an array of handlers.

A page route default-exports `defineRoute(...)` from `_/pages`,
returning the route's params/query schema, an optional loader via `load`,
and the optional `staticParams`.

### Specifics

- `page.*` renders the page as **UI only**: a `page.*` without an `index.ts` is not a route.
- `page.*` default-exports a component - <span class="text-nowrap">a **named function**</span>,
never an anonymous arrow, which may break Vite's HMR.
- Never export route data loading from `page.*` - the loader belongs in `index.ts` as `defineRoute`'s `load` option.
- Layouts are UI-only too - they do not load or validate route data.
- `useLoaderData()` is page-only.

## Never write the boilerplate yourself

When a new route, `use.ts`, page or layout is needed: **create the file empty** and let KosmoJS fill it in.
For a new page route, the empty `index.ts` is enough - its page file is seeded along with it.
Imports, factory signatures and seeded-file wiring change between releases,
so recalled boilerplate is the single most likely thing to be wrong.

KosmoJS owns the seeding; you own the logic you put inside it.

Two ways to land it:

- **Local machine** - the running dev server picks the file up on creation and fills it in.
- **Containers, CI, remote sandboxes** - do **not** rely on the dev server.
File watching inside containers is prone to inotify trouble (limits, wedged instances, lost events),
which shows up as files that are silently never filled. Create the empty files and run the **build** command instead:
it resolves routes with exactly the same code, deterministically, with no watcher involved.

## The three silent validation failures

These typecheck cleanly and misbehave at runtime. Check them before debugging anything else.
[Full&nbsp;list&nbsp;›](/validation/gotchas)

**1. A wrapping bracket hidden behind an alias.** The params tuple, the response tuple and the
`VRefine` constraint object must each have their `[]` / `{}` written **inline**:

```ts
defineRoute<"users/[id]", [number]>      // ✅
type Params = [number];
defineRoute<"users/[id]", Params>        // ❌ brackets hidden
```

Aliases *inside* the brackets are fine - it is the brackets themselves that are read from source.
Hide them and a params tuple rejects **every** request, while a response tuple produces **no schema at all**.

**2. Plain `number` where an integer is required.** `number` admits floats.
Use `VRefine<number, { minimum: 1, multipleOf: 1 }>` for an ID -
otherwise `1000.5` passes validation and fails later at the database, turning a clear validation error into a confusing query error.

**3. A non-string type on a target that doesn't coerce.** Only `query` coerces **numbers and booleans**;
route `params` coerce **numbers only**; `headers`, `cookies`, `form` and `raw` never coerce;
`json` carries real types natively.
[Details&nbsp;›](/backend/validation/payload#validation-targets)

## Legal validation-target combinations

One body target (`json`, `form` or `raw` - mutually exclusive),
plus any mix of metadata targets (`query`, `headers`, `cookies`, valid on every method).
Two body targets, or a body target on a `GET`, is a dev-time error: KosmoJS warns and disables the affected schema.
[Details&nbsp;›](/backend/validation/payload#validation-targets)

## Page validation

A page route's contract lives in `pages/**/index.ts`, not in `page.*`:

```ts
export default defineRoute<"users/[id]", [number], {
  tab?: "profile" | "posts";
}>();
```

- The second argument is the params tuple, in path order.
- The third argument **is** the query shape - keys directly, with no `{ query: ... }` wrapper.
`json`, `form`, `raw`, `headers`, `cookies` and `response` are backend targets with no page equivalent.
- Both type arguments must stay inline: `[...]` for params, `{ ... }` for query.
- Validation runs before the page renders and throws `ValidationError`; the nearest
`error.<ext>` file renders it, falling back to the root `pages/error.*`.
Unmatched URLs also render the root `pages/error.*` with `kind: "http"` and an `HTTPError` whose `status` is `404`.
[Frontend validation&nbsp;›](/frontend/validation/intro) · [Error files&nbsp;›](/frontend/validation/errors)

## Declare a `response` when the frontend consumes it

Without a `response`, the fetch client returns `Promise<unknown>` for that method,
there is no `ResponseT` entry, and no response validation or OpenAPI response schema.
Declaring `response: [200, "json", T]` switches on all four at once.
[Details&nbsp;›](/fetch/type-safety#without-a-response-the-result-is-unknown)

## Middleware placement

Shared across a route subtree -> a [cascading `use.ts`](/backend/cascading-middleware) in that folder:
it auto-wraps the folder and its subfolders and exports a `UseT` that cascades context types downward.
One route only -> an inline `use` inside `defineRoute`.
Global -> the [`api/use.ts`](/backend/middleware).
Before validation -> an [`edge:` prefixed slot](/backend/edge-middleware) on any of the above.
Every request, matched route or not -> [`api/app.ts`](/backend/middleware#app-middleware) - the only
layer that sees preflights, `405`s and unmatched URLs, so CORS belongs here.

Keep cascading middleware generic. It runs for sibling routes too, so a param like `id` may be `undefined` there.

## Navigation and framework hooks

The typed [Link](/frontend/navigation) takes a tuple of route name then params in path order -
`to={["users/[id]", 123]}` - plus an optional `query` prop.
TypeScript enforces the param types, so renaming a route folder surfaces an error at every stale `Link`.
The seeded `components/Link.*` is a thin wrapper over the engine-owned `_/components/Link`; style it there.
It imports `LinkComponent` and `LinkProps` from `_/components/Link`, and custom wrappers can do the same.

### Every frontend engine provides `_/use`.

`useLoaderData()`, `useParams()` and `useSearchParams()` from `_/use` are the unified readers:

- `useLoaderData` returns the typed result of the route's `load` in `index.ts`
- `useParams`/`useSearchParams` return `[getter, setter]`:
  the getter returns validated, coerced page values; the setter navigates to the same route with updated params/query.

Each framework's native router hooks remain available for raw values.

Solid's `useLoaderData` returns a reactive accessor (`data()`);
Svelte reads its hooks in markup or `$derived`.
[Details&nbsp;›](/frontend/hooks)

In a Svelte layout, never destructure the values read from `useRoute()` or the getter
of `useParams()`/`useSearchParams()` - keep the live getter and read it in markup or `$derived`,
so the live route data follows navigation.
[Details&nbsp;›](/frontend/hooks#hooks-in-a-layout)

Every frontend engine also exports `useRoute`, `useParamsEntries`, and `useNavigate`.
Only the MDX engine adds `useFrontmatter`.

### Layouts specifics

Layouts, just like error pages, are UI-only: they do not define loaders, do not validate page contracts,
and have no route loader data - never call `useLoaderData()` in them.

> A layout stays mounted across param/query changes;
giving it loader data would force it to re-render and refetch on every change.

If a layout deliberately needs live params/location,
use `useRoute()` from `_/use` or the framework's native hooks directly - an explicit escape hatch.
If it genuinely needs data, fetch clients are possible but an anti-pattern.

If some part of a layout should render based on a param,
move that part into the page - keep layouts lean.

## The dev server never shows the SSR path

Dev is **always** client-rendered - Vite with HMR - whether or not `frontend.ssr` is on.
The server entry and any SSG output exist only in a production build or via preview.
Do not reason about "the SSR code path" from what the dev server does;
run `pnpm preview` to see the real thing.
[Details&nbsp;›](/dev-build-run/production-preview)
