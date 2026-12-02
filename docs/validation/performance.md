---
title: About Performance
description: >-
    Understand KosmoJS validation performance - ahead-of-time compiled schemas
    with a cheap runtime check, syntactic type discovery with oxc,
    build-time evaluation with TypeBox, per-route caching keyed by every file a route's types reach.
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

### When It Becomes Noticeable

Full rebuilds happen in a few specific situations:

- Deleting the `var/lib/` folder manually
- KosmoJS releasing an update that bumps the cache version

A full rebuild re-derives every route, so it takes noticeably longer than an incremental one
on a large project. It is the same category of thing as clearing `node_modules`
or regenerating a Prisma client - infrequent and expected, not part of the normal edit-test cycle.

### Machine Time vs Human Time

Zod, Yup etc. have zero derivation overhead - because you write the schemas yourself.
That eliminates derivation time but adds an ongoing maintenance cost.

KosmoJS trades a little machine time for eliminating that manual work entirely.
For most workflows, that's a good deal.
