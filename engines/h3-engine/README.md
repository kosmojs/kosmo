# @kosmojs/h3-engine

H3 backend integration for KosmoJS.

> **Internal package.** Not published to npm and not installed directly.
> It reaches your project as a dependency of [`@kosmojs/dev`](../../packages/dev),
> which decides at build time which engines to run.

Fills the `backend` slot. Selected with:

```ts
// kosmo.config.ts
backend: { stack: "h3" }
```

## Notes

H3 handlers return their response value directly, and raw params live on `ctx.context.params`.

## Layout

```
src/
├── index.ts       engine definition (meta, dependencies, factory)
├── factory.ts     decides which files to deploy for a given project
└── templates/     the files it writes
```

Templates are Handlebars (`.hbs`) when they interpolate, plain source files otherwise.
Files written into a source folder are seeded only when blank, so editing one is never undone by a rebuild;
files under `var/lib/` are regenerated on every run.

## Documentation

- [Backend intro](https://kosmojs.dev/backend/intro.html)
- [Routing params](https://kosmojs.dev/routing/params.html)

## License

MIT
