---
title: Env Files
description: >-
    Env files loaded the Vite way, per source folder and per side -
    .env, .env.local, .env.[mode], envDir, envPrefix, --mode, and why production loads none.
head:
  - - meta
    - name: keywords
      content: >-
        env files, dotenv, .env, .env.local, envDir, envPrefix, import.meta.env,
        process.env, vite mode, --mode, twelve-factor
---

KosmoJS loads env files the way Vite does:
the same files, in the same order, with `envDir` and `envPrefix` working as they do in Vite.

| File | Loaded |
|---|---|
| `.env` | always |
| `.env.local` | always, meant to stay on your machine |
| `.env.[mode]` | in the given [mode](#modes) |
| `.env.[mode].local` | in the given mode, meant to stay on your machine |
| `.env:[scope]` | for that side only, in every mode |
| `.env:[scope].local` | same, meant to stay on your machine |
| `.env.[mode]:[scope]` | in the given mode, for that side only |
| `.env.[mode]:[scope].local` | same, meant to stay on your machine |

`[scope]` is `frontend`, `backend` or `sidecar`.

Within one directory, later files win, and scoped files outrank plain ones:

```txt
.env
  < .env.local
  < .env.[mode]
  < .env.[mode].local
  < .env:[scope]
  < .env:[scope].local
  < .env.[mode]:[scope]
  < .env.[mode]:[scope].local
```

Location is the outer axis: every file in the source folder outranks every file
in the project root, whatever its kind.

::: info POSIX filenames
The `:` separator is not valid on Windows. Scoped env files are for POSIX platforms.
:::

Keep `.local` files out of git by adding `*.local` to your `.gitignore`.

`$VAR`, `${VAR}` and `${VAR:-default}` expand, even when the key lives in another file.
`$(...)` is not run: an env file is data, not a script.

## Root first, then the folder

Env files are read from two places, in this order:

```txt
my-app/
├── .env              -> every folder
├── .env.local
└── src/
    └── admin/
        ├── .env      -> admin only, wins over the root
        └── kosmo.config.ts
```

Every file in the source folder wins over every file in the project root,
whatever its kind: a folder `.env` beats a root `.env.test:backend`.
Specificity applies inside one directory.

So the root holds what every folder shares, and a folder holds only what it overrides.

## Frontend, backend and sidecar

Each side of a source folder gets its env files separately, and reads them its own way.

**Frontend** values arrive in `import.meta.env`.
Only keys matching `envPrefix` reach it, `VITE_` by default,
because they end up in the browser bundle:

```ts
const api = import.meta.env.VITE_API_URL;
```

The frontend's SSR server and the in-process test API also read the unprefixed keys from the same files;
those values stay on the server and never enter the bundle.

**Backend** and **sidecar** values arrive in `process.env`,
so routes and libraries read them as they would anywhere else.
They get every key, unless you give that side an `envPrefix` of its own:

```ts [kosmo.config.ts]
export default defineConfig({
  backend: {
    stack: "hono",
    base: "/api",
    viteConfig: {
      // only APP_ keys reach the backend
      envPrefix: "APP_",
    },
  },
});
```

The dev server runs every source folder in one process, so they share one `process.env`.
A backend key that two folders set differently ends up with one value.
Keep such keys at the root, or give each folder its own name for them.

## Scoped files

A mode file can be scoped to one side with a `:[scope]` suffix:

```txt
.env:backend
.env:frontend
.env:sidecar

.env.test:backend
.env.test:frontend
.env.test:sidecar
```

`.env:[scope]` applies in every mode; `.env.[mode]:[scope]` only in that mode
and outranks the scope-wide file.

A scoped file loads only for its side, and outranks the plain files in the
same directory - so the test suites of two sides can point at different
databases while sharing the rest of the environment:

```txt
# .env.test
APP_ENV=test

# .env.test:backend
DATABASE_URL=file:test-api.db

# .env.test:frontend
DATABASE_URL=file:test-pages.db
```

The frontend's server-side values (`DATABASE_URL` above) reach its SSR server
and in-process test API; only `VITE_*` keys reach `import.meta.env`.

## envDir

To read one side's files from somewhere else, set its `envDir`, relative to the source folder:

```ts [src/admin/kosmo.config.ts]
export default defineConfig({
  frontend: {
    stack: "react",
    base: "/admin",
    viteConfig: {
      envDir: "env/client", // [!code hl]
    },
  },
});
```

That side then reads that directory only, neither the root nor the folder.
The other side keeps the default lookup.

`envDir: false` turns env files off for that side.

## The real environment wins

A key that is already in `process.env` when the server starts is never overwritten by a file.

A value set by your shell, a container or CI always wins over any env file.

## Modes

The mode picks which `.env.[mode]` files are loaded:

| Command | Default mode |
|---|---|
| `kosmo serve` (`pnpm dev`) | `development` |
| `kosmo preview` | `production` |
| `kosmo build` | `production` |
| `pnpm test` | `test` |

Pass `--mode` to pick another:

```sh
pnpm dev --mode stage
pnpm build --mode stage
pnpm test --mode stage
```

With `--mode stage`, `.env.stage` and `.env.stage.local` are loaded
on top of `.env` and `.env.local`.

## Changes restart the server

Saving an env file of the current mode, at the root or in a source folder,
restarts the dev server in a fresh process, and `preview` the same way.
Every value is read again from scratch.
[Details&nbsp;›](/cli/serve#restarts-on-config-change)

## Production

A built backend loads no env files.

`dist/run.js` reads `process.env` as it finds it, the twelve-factor way.
Set the values in your host or container, or hand Node a file:

```sh
node --env-file .env.production dist/run.js -p 4556
```

`kosmo preview` loads the env files of its mode before it starts `dist/run.js`,
so a preview runs with the same values the files hold.

The frontend works the other way round: `kosmo build` inlines its values into the bundle.
What `import.meta.env.VITE_API_URL` returns in production is whatever the build saw.
