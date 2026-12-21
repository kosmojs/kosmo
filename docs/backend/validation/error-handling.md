---
title: Validation Errors
description: Handle ValidationError instances with detailed error information including scope,
    error messages, field paths, and structured ValidationErrorEntry data.
head:
  - - meta
    - name: keywords
      content: error handling, ValidationError, error messages, validation scope,
        error logging, field errors, structured errors, error response
---

When validation fails - on parameters, request payload, or response - KosmoJS throws a `ValidationError`
with detailed information about what went wrong and where.

Your `api/errors.ts` is the central place to handle it. The seeded file gives you a working default;
customize it freely to add logging, change response formats, or handle specific error types differently.
[Details&nbsp;›](/backend/error-handling)

## ValidationError Properties

```ts
export class ValidationError extends Error {
  public target: ValidationTarget;   // which part of the request failed
  public errors: Array<ValidationErrorEntry> = [];
  public errorMessage: string;       // all errors as a single readable string
  public errorSummary: string;       // e.g. "2 validation errors found across 2 fields"
  public route: string;
  public data: unknown;              // the data that failed validation
}

export type ValidationErrorEntry = {
  keyword: string;                   // JSON Schema keyword that triggered the error
  path: string;                      // path to the invalid field
  message: string;                   // human-readable description
  params?: Record<string, unknown>;  // constraint details, e.g. { limit: 5 }
  code?: string;                     // optional code for i18n / custom handling
};
```

The `target` property tells you exactly which part of the request failed:
`"params"`, `"query"`, `"headers"`, `"cookies"`, `"json"`, `"form"`, `"raw"`, or `"response"`.

**Common handling patterns:**

:::tabs key:backend variant:code
== Hono
```ts
// Hono: api/errors.ts

// All errors as a readable string
if (error instanceof ValidationError) {
  const { target, errorMessage } = error;
  // e.g. "Validation failed: user: missing required properties: "email", "name";
  //       password: must be at least 8 characters long"
  return ctx.json({ error: errorMessage }, 400);
}

// Field-level errors (useful for form responses)
if (error instanceof ValidationError) {
  const messages = error.errors.map(e => `${e.path}: ${e.message}`);
  return ctx.json({ error: "validation_error", target: error.target, messages }, 400);
}

// Log the invalid data, return a summary
if (error instanceof ValidationError) {
  logger.error("Validation failed", { target: error.target, data: error.data });
  return ctx.json({ error: error.errorSummary }, 400);
}
```

== H3
```ts
// H3: api/errors.ts

// All errors as a readable string
if (error instanceof ValidationError) {
  const { target, errorMessage } = error;
  // e.g. "Validation failed: user: missing required properties: "email", "name";
  //       password: must be at least 8 characters long"
  ctx.res.status = 400;
  return { error: errorMessage };
}

// Field-level errors (useful for form responses)
if (error instanceof ValidationError) {
  const messages = error.errors.map(e => `${e.path}: ${e.message}`);
  ctx.res.status = 400;
  return { error: "validation_error", target: error.target, messages };
}

// Log the invalid data, return a summary
if (error instanceof ValidationError) {
  logger.error("Validation failed", { target: error.target, data: error.data });
  ctx.res.status = 400;
  return { error: error.errorSummary };
}
```

== Koa
```ts
// Koa: api/errors.ts

// All errors as a readable string
if (error instanceof ValidationError) {
  const { target, errorMessage } = error;
  // e.g. "Validation failed: user: missing required properties: "email", "name";
  //       password: must be at least 8 characters long"
  ctx.status = 400;
  ctx.body = { error: errorMessage };
}

// Field-level errors (useful for form responses)
if (error instanceof ValidationError) {
  const messages = error.errors.map(e => `${e.path}: ${e.message}`);
  ctx.status = 400;
  ctx.body = { error: "validation_error", target: error.target, messages };
}

// Log the invalid data, return a summary
if (error instanceof ValidationError) {
  logger.error("Validation failed", { target: error.target, data: error.data });
  ctx.status = 400;
  ctx.body = { error: error.errorSummary };
}
```
:::

## Validation message languages

Built-in validation messages are localized through a folder's `validation.messages` configuration:

```ts [kosmo.config.ts]
export default defineConfig({
  validation: {
    messages: {
      en: {}, // use every default English message
      de: {
        STRING_MIN_LENGTH: "muss mindestens %d Zeichen lang sein",
      },
      default: "en",
      cookie: "lang",
    },
  },
});
```

- Each language entry is a `MessagesObject`. `{}` means all default keys for that language;
keys you provide override only those defaults.
- `default` is used when no cookie is present (`"en"` by default).
- `cookie` names the cookie read on both the backend and the frontend (`"lang"` by default).
If neither the cookie nor `default` selects a language, `en` is used.
- KosmoJS ships language packs. If your language is not included,
open an issue or a pull request providing the pack.
- The UX is yours: KosmoJS only reads the cookie and does not provide a language switcher or general i18n layer.
- Only validation messages are localized; other errors remain in English and are intended for development, not user-facing pages.

[Details&nbsp;›](/essentials/config#validation-messages)
