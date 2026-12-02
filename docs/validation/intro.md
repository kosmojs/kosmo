---
title: Runtime Validation
description: >-
    KosmoJS runtype validation automatically converts TypeScript types into JSON Schema with runtime validators.
    Write types once, get compile-time and runtime safety without schema duplication.
head:
  - - meta
    - name: keywords
      content: runtime validation, typebox, json schema, runtype validation,
        typescript validation, type safety, end-to-end validation
---

KosmoJS calls its approach **runtype validation**: your TypeScript types are
automatically converted into JSON Schema and validated at runtime.

::: tip "Runtype" is a shorthand, not an industry standard you're expected to already know
A *run*time check derived from a *type*.
If you've used Zod or Yup, this inverts the direction: instead of writing a schema and inferring a type from it,
you write the type and the schema is derived from it.
:::

No separate schema language to learn. No schemas drifting out of sync with your types.
<span class="text-nowrap">One type definition</span> becomes the source of truth for:
- [backend&nbsp;validation](/backend/validation/intro) for API requests
- [frontend&nbsp;validation](/frontend/validation/intro) for page params and query
- client-side validation in typed [fetch&nbsp;clients](/fetch/validation)
- [OpenAPI](/openapi/intro) 3.1 specification

## Understanding Runtype Validation

When you provide type annotations to your route parameters, payloads, and responses,
`TypeScript` gives you compile-time checking - autocomplete, refactoring safety, and error detection before you run your code.

But compile-time checks don't protect you at runtime.
When actual HTTP requests arrive with unpredictable data from the outside world,
`TypeScript` is no longer in the picture.

Runtype validation closes this gap.
The same type definitions that give you compile-time safety
also produce validation logic that runs when requests arrive,
ensuring that incoming data actually matches what your types promise.

## End-to-End Validation

Runtype validation happens at both ends:
the client validates before sending requests,
and the server validates before processing them.

Fetch clients validate request data on the client side before making any network request.
If validation fails, the client throws immediately - no round trip needed.

This uses the exact same schemas that validate on the server,
so what the client considers valid and what the server accepts are always in sync.

Double validation is not a performance cost - it's a performance gain.
Invalid requests never reach your server, saving bandwidth and compute.
Users also get instant feedback instead of waiting for a server response.

## Where Validation Runs

The same derivation pipeline feeds two route surfaces:

- **API routes** validate params, payloads, metadata and responses.
[Backend validation&nbsp;›](/backend/validation/intro)
- **Page routes** validate params and query before the page renders.
[Frontend validation&nbsp;›](/frontend/validation/intro)

The shared pieces - `VRefine`, type resolution, derivation and caching - are documented
in this section. The target-specific rules live with the routes that use them.

## How Derivation Works

KosmoJS uses AST parsing to extract types from your route files,
then AOT compilation to emit high-performance validation routines in your `var/lib` directory.

For each validated type, [TypeBox](https://github.com/sinclairzx81/typebox) produces a JSON Schema
and a compiled validator function tailored specifically to that structure -
direct property checks with minimal overhead, not a generic JSON Schema interpreter.

The derived code lives in `var/lib/`, keeping your source directories focused on business logic.
At production build time it's bundled like any other dependency.

You don't need to read or understand the derived code to use validation.
If you're curious about performance characteristics or need to troubleshoot,
see [Validation Performance](/validation/performance).
