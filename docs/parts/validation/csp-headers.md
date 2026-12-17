## CSP headers

If you send `Content-Security-Policy` headers, make sure to add `'unsafe-eval'` to the `script-src` entry.

TypeBox uses it to evaluate compiled schema validators once;
without it, every validation falls back to slower dynamic schema checks.

To disable evaluation entirely,
set [validation.settings.useAcceleration](/essentials/config#validation) to `false`.
This may be desirable for applications that restrict runtime code evaluation,
regardless of whether CSP headers are set.

::: warning Use with caution
This disables acceleration on both the frontend and backend and may significantly degrade backend performance.
As a best practice, allow `'unsafe-eval'` on the frontend and leave `useAcceleration` at its default value.
:::
