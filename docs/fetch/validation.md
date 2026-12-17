---
title: Validation
description: >-
    Automatic client-side validation with TypeBox schemas before network requests.
    Use check, errors, errorMessage methods for form validation with performance optimization patterns.
head:
  - - meta
    - name: keywords
      content: >-
        client validation, form validation, typebox, validation schemas, check method,
        validation errors, nested field validation, performance optimization, real-time validation
---

Fetch clients validate parameters and payload before making any network request -
<span class="text-nowrap">using the exact same schemas</span> as the server.
Invalid data throws immediately, <span class="text-nowrap">no round trip needed</span>.

This happens automatically. There is no validation logic to wire up: call the client method
and validation is already part of the request path.

Schemas only need to be loaded manually when you want to drive your own form validation.

## Validation Schemas

Fetch clients are loaded lazily per route, and so are their schemas.
Both come from the same per-route asset, so loading the client loads its schemas too.
Call `loadValidationSchemas()` before using them for form feedback:

```ts
const validationSchemas = await fetchClients["users"].loadValidationSchemas();

validationSchemas.params;      // parameter validation
validationSchemas.json.POST;   // JSON payload validation for POST
```

For real-time field validation, load once when the form mounts
and keep the resolved schemas in state.
For submit-only validation, `await` it in the submit handler.

Each schema has following methods:

- **`check(data)`** - fast boolean check, safe to call on every keystroke
- **`errors(data)`** - returns `Array<ValidationErrorEntry>` with field-level detail; only call after `check` returns false
- **`errorMessage(data)`** - all errors as a single readable string
- **`errorSummary(data)`** - brief overview, e.g. `"2 validation errors found across 2 fields"`
- **`validate(data)`** - throws a `ValidationError` when the data fails, instead of returning a boolean

`check` is cheap. `errors`, `errorMessage`, and `errorSummary` are heavier - gate them behind `check`.
`validate` runs `check` and collects the details only on failure.

## Field Paths

Nested field errors use arrow notation: `"customer -> address -> city"`.
Match them with word-boundary regex to avoid false positives:

```ts
const emailError = errors.find(({ path }) => /\bemail\b/.test(path));
```

## Per-Field Validation Performance

Schemas validate entire objects, not individual fields. This creates a subtle issue
when validating fields as users type: on a partially-filled form, `check` returns false
for missing required fields - not just the one you're testing - which triggers
unnecessary `errors()` calls on every keystroke.

The fix is to merge the actual field value into a fully-valid placeholder payload,
so `check` only fails when the field under test actually has a problem:

```ts
// Define a valid baseline - all required fields filled with values that pass all constraints.
// This is a one-time setup per form, not per keystroke.
const validPayload = { name: "Valid Name", email: "valid@example.com", age: 25 };

// On input event for "name" - override just that field
const payload = { ...validPayload, name: event.target.value };

if (!validationSchemas.json.POST.check(payload)) {
  const nameError = validationSchemas.json.POST.errors(payload).find(e => e.path === "name");
  // show nameError.message near the name field
}
```

Each field gets its own merge - `{ ...validPayload, email: event.target.value }` for email, and so on.
The placeholder values for other fields are never submitted anywhere,
they just keep `check` from firing false negatives.

Most forms don't need this. If you validate on submit rather than on input,
or your form has only a few fields, direct validation works fine.
It matters for complex forms with many required fields that validate in real time.

On submit, always validate the actual payload - not the merged one:

```ts
if (!validationSchemas.json.POST.check(actualPayload)) {
  const errors = validationSchemas.json.POST.errors(actualPayload);
  // surface all errors at once
  return;
}

await useFetch.POST([], actualPayload);
```

<!-- @include: ../parts/validation/csp-headers.md -->
