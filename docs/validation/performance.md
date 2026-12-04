---
title: About Performance
description: >-
    Understand KosmoJS validation performance - ahead-of-time compiled schemas
    with a cheap runtime check, syntactic type discovery with oxc,
    build-time evaluation with TypeBox, and optional per-route caching keyed by every file a route's types reach.
head:
  - - meta
    - name: keywords
      content: validation performance, runtime validation, AOT, ahead-of-time,
        typebox check, validation throughput, high load APIs, type analysis,
        caching, derivation time, oxc, dependency graph, background processing
---

Validation has two performance surfaces: the cost a request pays while validating,
and the cost the build and dev loop pays while deriving the schema.

## Runtime

Validation routines on the request path are compiled **ahead-of-time**.
The schema was derived before the request arrived,
and [TypeBox](https://github.com/sinclairzx81/typebox) compiles it when the module loads -
not per request.

By the time a handler runs, there is no TypeScript parsing, no schema construction,
and no validator compilation left to do.

Each value goes through TypeBox's compiled `Check` first.
On most schemas that check finishes in **under a millisecond**.
Only a value that fails goes down the error path,
where TypeBox collects the field-level errors.

A valid request pays for the cheap boolean-like check and nothing else; the more
expensive diagnostic work happens exactly when there is something to report.

That split is what keeps validation comfortable on high-load APIs.
Successful traffic does the minimum work, the compiled schema is shared instead of rebuilt per request,
and the cost tracks the shape of the payload rather than type-analysis overhead.

## Derivation Time

Schema derivation reads your types from the source: [oxc](https://oxc.rs) parses the route,
follows its imports - through re-exports and aliases, to every file the validation types reach -
and [TypeBox](https://github.com/sinclairzx81/typebox) evaluates the collected types to JSON Schema.

Nothing is type checked, which keeps derivation fast and runs it in the background,
alongside the Vite dev server.

By the time you've saved a file and switched to the browser, the schema is ready.

### Caching

There is **no derivation cache by default**. Every build resolves the types again.
Resolving hundreds of routes still takes only a few seconds; `cacheDir` removes even that pass.

To reuse resolved types, set the top-level `cacheDir` to a directory relative to the config file:

```ts [src/app/kosmo.config.ts]
import { defineConfig } from "@kosmojs/dev";

export default defineConfig({
  // ...
  cacheDir: "cache",
});
```

`cacheDir` is shared by cache-producing features, keyed by cache version and by API/pages scope:

```txt
cache/
├── api/
│   └── users/[id]/typemap.json
└── pages/
    └── dashboard/[view]/typemap.json
```

Each `typemap.json` is tied to the route file and every type file it references.
When either changes, that route is resolved again.

`cacheDir` is a normal project directory, not a build artifact.
Commit it: the cache stores relative paths and content hashes,
so it persists across clones, CI runs and platforms.

### When It Becomes Noticeable

Without `cacheDir`, every build is a full derivation pass.

With `cacheDir`, a full rebuild happens when:

- the cache directory is deleted
- KosmoJS releases an update that bumps the cache version

A full rebuild re-derives every route, but that is still a few seconds for hundreds of routes.
It is infrequent and expected, not part of the normal edit-test cycle.

### Machine Time vs Human Time

Zod, Yup etc. have zero derivation overhead - because you write the schemas yourself.
That eliminates derivation time but adds an ongoing maintenance cost.

KosmoJS trades a little machine time for eliminating that manual work entirely.
For most workflows, that's a good deal.
