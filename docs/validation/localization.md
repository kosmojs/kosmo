---
title: Validation Localization
description: >-
    Localize KosmoJS validation messages with validation.messages,
    language packs and a language cookie shared by backend and frontend validation.
head:
  - - meta
    - name: keywords
      content: >-
        validation localization, validation messages, i18n, language packs, cookie,
        localized errors, validation.messages, TypeBox messages
---

KosmoJS ships localized validation messages for backend and frontend validation.

Only validation messages are localized: other errors stay in English
and are intended for development, not user-facing pages.

KosmoJS does not provide general i18n or a language switcher -
it only reads the language cookie and applies the matching message pack.

## Configuration

Choose the languages your app uses and optionally override individual messages
in the folder's `kosmo.config.ts`:

```ts [src/app/kosmo.config.ts]
import { defineConfig } from "@kosmojs/dev";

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

`messages` maps language codes to `MessagesObject` overrides:

- `{}` uses all default messages for that language.
- Keys you provide override only those defaults; the rest of the language pack is kept.
- Values use the same format placeholders as the defaults, such as `%d` and `%s`.
- `default` is used when no supported cookie language is present (`"en"` by default).
- `cookie` names the cookie read on both backend and frontend (`"lang"` by default).

Only configured languages (plus the English fallback) are included,
so listing only the languages you need keeps the output small.

## Language resolution

The language is resolved in this order:

1. The value of the named cookie, when it matches a supported language pack.
2. Otherwise `default`, when set and supported.
3. Otherwise `"en"`.

The backend reads the cookie from the incoming request.
The frontend reads it from `document.cookie` in the browser
and from the request headers during SSR.

KosmoJS only reads the cookie - writing it is your application's job:

```ts
document.cookie = "lang=de; path=/; max-age=31536000; SameSite=Lax";
```

Use a custom cookie name when your app already uses a different one:

```ts
validation: {
  messages: {
    en: {},
    de: {},
    default: "en",
    cookie: "locale",
  },
}
```

## Explicit language for forms

Validation schemas normally resolve the language from the cookie automatically.
When validating a form or calling schema methods directly,
you can pass the language explicitly instead:

```ts
const schema = validationSchemas.json.POST;

if (!schema.check(payload)) {
  const errors = schema.errors(payload, "de");
  // errors[0].message is localized to German
}
```

`errors`, `errorMessage`, `errorSummary`, and `validate` all accept an optional language code
(or a cookie context object such as `{ cookies: { lang: "de" } }`).

Inside a handler, the cookie-selected language is already applied to validation errors.
On the client, fetch clients validate with the same configured messages,
so form feedback matches server-side errors.

## Supported languages

KosmoJS ships the following language packs:

| Code | Language |
| --- | --- |
| `ar` | Arabic |
| `bg` | Bulgarian |
| `cs` | Czech |
| `da` | Danish |
| `de` | German |
| `el` | Greek |
| `en` | English |
| `es` | Spanish |
| `fi` | Finnish |
| `fr` | French |
| `he` | Hebrew |
| `hi` | Hindi |
| `hr` | Croatian |
| `hu` | Hungarian |
| `id` | Indonesian |
| `it` | Italian |
| `ja` | Japanese |
| `ko` | Korean |
| `nb` | Norwegian Bokmål |
| `nl` | Dutch |
| `pl` | Polish |
| `pt` | Portuguese |
| `ro` | Romanian |
| `ru` | Russian |
| `sr` | Serbian |
| `sv` | Swedish |
| `th` | Thai |
| `tr` | Turkish |
| `uk` | Ukrainian |
| `vi` | Vietnamese |
| `zh` | Chinese (Simplified) |

If your language is not included, open an issue or a pull request providing the pack.
