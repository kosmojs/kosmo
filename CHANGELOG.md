## [0.10.4](https://github.com/kosmojs/kosmo/compare/v0.10.3...v0.10.4) (2026-12-30)

### Improvements

* **solid:** forward the wrapped component's preload() onto the returned PageRoute ([180ba2e](https://github.com/kosmojs/kosmo/commit/180ba2ec5e2dac2586d19b20c9c94ce1d1c3eb19))

  now Solid Router's existing link preloading warms page chunks

## [0.10.3](https://github.com/kosmojs/kosmo/compare/v0.10.2...v0.10.3) (2026-12-29)

### Code Refactoring

* **react:** remove inner null Suspense wrappers ([cf9251b](https://github.com/kosmojs/kosmo/commit/cf9251b9e144375be068fbaaca0e5ad5a0b2e5c5))
* **solid:** consolidate route wrappers into a single component ([b6b221b](https://github.com/kosmojs/kosmo/commit/b6b221b6d1b2a718eb1c96f172fede1a9989bac1))
* **vue:** consolidate route wrappers into a single component ([47aa4d6](https://github.com/kosmojs/kosmo/commit/47aa4d65e49a52fd28227755d77935fc841f78c9))

## [0.10.2](https://github.com/kosmojs/kosmo/compare/v0.10.1...v0.10.2) (2026-12-26)

### Bug Fixes

* **solid:** fix Link component to keep the href computation in a tracked scope ([3c1f5ca](https://github.com/kosmojs/kosmo/commit/3c1f5ca5d8c9874d3cfbe16bf2faa26a229b4ab2))

## [0.10.1](https://github.com/kosmojs/kosmo/compare/v0.10.0...v0.10.1) (2026-12-26)

### Features

* provide uniform useParams() and useParamsEntries() hooks for all engines ([d08f0a7](https://github.com/kosmojs/kosmo/commit/d08f0a7e7b6b94dbafe2516ed176bdee0b43ba84))
* unified navigation via useNavigate() hook from _/use, and Link component ([5e26fe6](https://github.com/kosmojs/kosmo/commit/5e26fe644c367c98d73b00a2dd0b41bcad213cdb))

### Improvements

* rework Link component to a thin wrapper around _/components/Link ([0288bdf](https://github.com/kosmojs/kosmo/commit/0288bdfc5c0d42300d9c0b991508743a86c451bf))

## [0.10.0](https://github.com/kosmojs/kosmo/compare/v0.9.3...v0.10.0) (2026-12-26)

### Code Refactoring

* add root error file at pages/error.* ([d19fb7e](https://github.com/kosmojs/kosmo/commit/d19fb7e90d8e469c733fb5e92be9e24ef7005957))

  pages/404.* are now deprecated, the root error file also renders 404
  errors
* update useParams() and useSearchParams() to return [getter, setter] tuple ([bb5bb93](https://github.com/kosmojs/kosmo/commit/bb5bb9340d5b3b5cbe8e40048488bf085b44eba4))

## [0.9.3](https://github.com/kosmojs/kosmo/compare/v0.9.2...v0.9.3) (2026-12-22)

### Bug Fixes

* **backend:** fix metaparser typing ([8f15c24](https://github.com/kosmojs/kosmo/commit/8f15c2416e27370269eb6fa5cca72000e606882b))
* **core:** fix defineRoute typing ([fa3d59c](https://github.com/kosmojs/kosmo/commit/fa3d59c82e58ce7fc4df0c860c95e2479d5658fc))
* **h3:** fix context typing ([2cd4f09](https://github.com/kosmojs/kosmo/commit/2cd4f09657460989688161d79a0a12ecebddda77))
* **h3:** fix use typing ([9e12e08](https://github.com/kosmojs/kosmo/commit/9e12e08351d27dd209a7416ec9d0893b6611a019))
* **hono:** fix context typing ([c1fc007](https://github.com/kosmojs/kosmo/commit/c1fc007048091bbab58d974c83bd8b527530cabd))
* **koa:** fix use typing ([14107e3](https://github.com/kosmojs/kosmo/commit/14107e3dcbd7752517822c126f1a6737d2b9b03b))
* **mdx:** fix use typing ([0a30834](https://github.com/kosmojs/kosmo/commit/0a308340e3475137de5679dfbbe3e69f2d8251ee))
* **react:** fix use typing ([e4fc445](https://github.com/kosmojs/kosmo/commit/e4fc445577bdb2c3f60cd48224a8546a94be4d8e))
* **solid:** preserve errors so error files can render them with their status ([d898ed5](https://github.com/kosmojs/kosmo/commit/d898ed59b8eca003621eea1a1c5c107aa0a0b762))
* **svelte:** fix use typing ([da668ee](https://github.com/kosmojs/kosmo/commit/da668ee115869c5cb472a4f93e5d61362e0cce16))

### Code Refactoring

* **vue:** defineAsyncComponent no more needed; the router handles lazy components itself ([3f99143](https://github.com/kosmojs/kosmo/commit/3f991434d7ddec7ea54202cfca938e14bc9c5294))

## [0.9.2](https://github.com/kosmojs/kosmo/compare/v0.9.1...v0.9.2) (2026-12-22)

### Bug Fixes

* **kosmojs:** hono is a runtime dependency, used by ssr server ([3afaa10](https://github.com/kosmojs/kosmo/commit/3afaa10009928171382b0e0850710583fa594986))

## [0.9.1](https://github.com/kosmojs/kosmo/compare/v0.9.0...v0.9.1) (2026-12-22)

### Improvements

* **vitest:** revamp test harness clients to throw on errors ([e9c9362](https://github.com/kosmojs/kosmo/commit/e9c9362d3d8b377d661aca5e35ec0162b9add28e))

## [0.9.0](https://github.com/kosmojs/kosmo/compare/v0.8.6...v0.9.0) (2026-12-21)

### Features

* localization for validation messages ([a71c628](https://github.com/kosmojs/kosmo/commit/a71c62841641b5290aa6090e8f61b9a5a6c032c4))
* support declarative page redirects via defineRoute ([83fcf74](https://github.com/kosmojs/kosmo/commit/83fcf7479a697bfa4b92fe8254fcbda234fafe43))

  - defineRoute's redirect option can take an absolute path, a fully
  qualified URL, or an sync/async function receiving raw params and query
  - redirects run before validation and loaders
  - default string redirects to 302 and preserve thrown Response status
* support route-name and function page loaders ([c948d4b](https://github.com/kosmojs/kosmo/commit/c948d4be9fe5f88bdb1ea696ada99400d0649fd2))

  - replace loader() and the fourth type argument with defineRoute's load
  option
  - allow load to name a compatible GET API route and wire its fetch
  client automatically
  - validate route-name loaders against API GET support, params, and query
  compatibility
  - type route-name loader results from ResponseT and function loaders
  from their explicit return annotation
  - emit one page assets module containing validation schemas and the
  optional loader

### Bug Fixes

* adjust types after deps bump ([adef9ba](https://github.com/kosmojs/kosmo/commit/adef9ba7469e6df68e10e9d730489cf2866b1262))
* **solid:** tear down a server render that fails in its first pass ([80b4d14](https://github.com/kosmojs/kosmo/commit/80b4d14640a33aac3cc5d191abfaa39af16e39c7))

  a component throwing synchronously escaped Solid's renderToStream with
  the render still live; its pending loader data and Loading boundaries
  then settled against it and rejected unhandled

### Code Refactoring

* consolidate runtime code and lazy-load route assets ([069d739](https://github.com/kosmojs/kosmo/commit/069d7391b42e84842d5142ea0b130195379e2c64))

  - move fetch, SSR and typebox helpers into @kosmojs/core
  - fold fetch-engine into core-engine and emit one asset per API route
  - normalize generated paths (api/, pages/index.ts, typebox.ts) across
  engines
* move loaders to index.ts ([e2a03b0](https://github.com/kosmojs/kosmo/commit/e2a03b05a6e3ea93f7022ab5da94a108f84d13b6))

  - define page loaders in each route's index.ts alongside its contract
  - run validation before loaders and keep layouts UI-only
  - pass validated params, query, and signal to loader context
  - unify loader resolution across React, Solid, Vue, Svelte, and MDX
  - update docs, templates, and fixtures for index.ts loaders
* rename @kosmojs/core to kosmojs ([24b8e34](https://github.com/kosmojs/kosmo/commit/24b8e34e8197a9dc4a779833b9c66721601b0126))
* **solid:** upgrade to solidjs v2 ([fe66b63](https://github.com/kosmojs/kosmo/commit/fe66b63e653a37f79ef1ed2ee4549b0b2134ee35))
* **ssr:** let render errors throw, handle only operational errors backed by an error file ([ca92ffe](https://github.com/kosmojs/kosmo/commit/ca92ffe7cb122c8823b7f8ca0d489788b17bb667))

  no more CSR fallback hiding the errors behind a client shell. now hard
  errors throw and each framework is responsible to handle them

### Improvements

* **backend:** consolidate error handling ([a4835a8](https://github.com/kosmojs/kosmo/commit/a4835a82e17ee4284b41f7cb8e6b9ea705b76543))
* **cli:** sidecar disabled by default ([18145cb](https://github.com/kosmojs/kosmo/commit/18145cbedc966eae9f7c45e9163ce3ba18eec5f5))
* load page schemas dynamically per route ([a8208a5](https://github.com/kosmojs/kosmo/commit/a8208a5e4ff838a7a3216014933e131c6922b832))

  - emit each page's validation schema as a per-route asset
  - load schemas dynamically in the client loader and statically on SSR
  - validate params/query before the page's own data loader
  - expose schemas only to page hooks through page-scoped context
  - keep layouts contract-free with raw router values
  - remove the static pages/schemas module and render-time validation
  guards
  - regenerate assets on seed, watch, build, and typecheck
  - delete stale route assets on route removal
  - add integration coverage for dev/build/typecheck asset cleanup and
  sizes
* **solid:** revamp redirects implementation ([a33788d](https://github.com/kosmojs/kosmo/commit/a33788d8ef62c439da390db07cca8f732882b99a))

  - use native router matcher instead of a second matcher
  - do not navigate when a link preload hits a redirecting route
  - keep route data pending while a client redirect navigates the document
  - cancel the dropped stream when the router redirects during render

## [0.8.6](https://github.com/kosmojs/kosmo/compare/v0.8.5...v0.8.6) (2026-12-10)

### Features

* scoped env files ([cffb225](https://github.com/kosmojs/kosmo/commit/cffb22590bacbde66c5d0dce93c126ec93ec5f98))

  Env files can now be scoped with `:[scope]`, where scope is `frontend`,
  `backend` or `sidecar`:

  ```txt
  .env                  every side, every mode
  .env.local
  .env.[mode]
  .env.[mode].local
  .env:[scope]          that side, every mode
  .env:[scope].local
  .env.[mode]:[scope]   that side, one mode
  .env.[mode]:[scope].local
  ```

### Bug Fixes

* **api:** fix bodyless responses ([075ca39](https://github.com/kosmojs/kosmo/commit/075ca39ae422e87cdff6d16d3a9a2997b0d0cf27))

  The response tuple no longer assumes every variant carries a schema.
  Status-only variants - `[204]`, `[304]`, `[409]` - are accepted in the
  types, and response validation skips the body check for them instead of
  failing to compile.

### Improvements

* run engines seed routine before typecheck ([b6be19f](https://github.com/kosmojs/kosmo/commit/b6be19f749abd29976c61d7687cbfab973ccfc00))

  also relocate repo-wide types into core package

## [0.8.5](https://github.com/kosmojs/kosmo/compare/v0.8.4...v0.8.5) (2026-12-08)

## [0.8.4](https://github.com/kosmojs/kosmo/compare/v0.8.3...v0.8.4) (2026-12-08)

### Bug Fixes

* **lib:** fix nodePrefix plugin to not double prefix node: imports ([1c700da](https://github.com/kosmojs/kosmo/commit/1c700da2872a07746239f8907373a5b6056c85e7))

## [0.8.3](https://github.com/kosmojs/kosmo/compare/v0.8.2...v0.8.3) (2026-12-07)

### Bug Fixes

* **fetch:** fix clients typing ([8851812](https://github.com/kosmojs/kosmo/commit/8851812980ec77f36a4062dbed4b9df358eff6c2))

## [0.8.2](https://github.com/kosmojs/kosmo/compare/v0.8.1...v0.8.2) (2026-12-07)

### Bug Fixes

* **fetch:** fix clients typing ([f064d88](https://github.com/kosmojs/kosmo/commit/f064d8867a76e2146c817712841ea51bab6d1c4e))

### Code Refactoring

* relocate error classes from core/errors to core ([7a2761f](https://github.com/kosmojs/kosmo/commit/7a2761feb592fddd321c22ae39f5bd439e3eaf84))

### Improvements

* ensure page validation always run before loaders ([b7cc4ef](https://github.com/kosmojs/kosmo/commit/b7cc4ef10580d00aee5741ae9beeb428b8816076))

## [0.8.1](https://github.com/kosmojs/kosmo/compare/v0.8.0...v0.8.1) (2026-12-05)

## [0.8.0](https://github.com/kosmojs/kosmo/compare/v0.7.6...v0.8.0) (2026-12-05)

### Features

* frontend validation ([bc726ed](https://github.com/kosmojs/kosmo/commit/bc726ed04984e451b48d39a3ff202de6cb1a2dc6))

  Page's params/query are validated before page rendered.
  Schema defined in page's index.ts; errors rendered by page's error file.
  Works uniformly in browser and SSR.

### Bug Fixes

* **dev:** fix a potential queue deadlock in chassis ([bc86203](https://github.com/kosmojs/kosmo/commit/bc862038dbaad031ef66680c3851d9b92d461121))

### Code Refactoring

* custom templates takes a path containing template files ([f1c6d97](https://github.com/kosmojs/kosmo/commit/f1c6d972cb111bd688053c17347e25a48a0c9859))

  - templates maps a route pattern to a directory, relative to
  kosmo.config.ts
  - frontend: index.tpl, page.tpl, layout.tpl; backend: index.tpl, use.tpl
  - each file optional, a missing one falls back to the built-in
  boilerplate
  - rendered with Handlebars, the route entry itself as context ({{name}})
  - string and function templates removed
* index.ts is the new page route identifier ([2d19473](https://github.com/kosmojs/kosmo/commit/2d19473a31957f991172889219ddf62a4637aaf0))

  - pages/**/index.ts defines a route, page.<ext> renders it
  - index.ts holds defineRoute<"name">() from _/pages, same in every
  framework
  - page.<ext> keeps the component, loader/preload and staticParams
  - MDX takes page.mdx only
  - empty index.ts or page file is seeded
* relocate dev helpers from core to lib ([b08ad86](https://github.com/kosmojs/kosmo/commit/b08ad86dcab174b27bb655c6817e9803a5840f8f))
* rename generators to engines ([8e39c7a](https://github.com/kosmojs/kosmo/commit/8e39c7a1b833cee91d63d6eb8e4c859af168cab4))

### Improvements

* lazy-load fetch clients ([743cbdf](https://github.com/kosmojs/kosmo/commit/743cbdf5f4ad91ac16376e3db54e3b5e10fbc2aa))

  Also validation schemas loaded manually via loadValidationSchemas()
* provide cacheDir option to store typemap cache in a git-tracked folder ([5718448](https://github.com/kosmojs/kosmo/commit/571844808f65718f2189609c57cfc16c61ab6b35))

  and decouple it from var/lib, which is now fully disposable
* **routing:** a splat that occupies a whole segment must be the last segment ([b6adefd](https://github.com/kosmojs/kosmo/commit/b6adefd15b7162bc67c607b98a038cba79a756db))

  A splat inside a mixed segment can carry a suffix and later segments, as
  in `products/{...path}.[ext]/details`.
* **ssg:** define static params in page's index.ts ([2ea6ebf](https://github.com/kosmojs/kosmo/commit/2ea6ebf3019a296603b4d01ce648ab7857313a56))

## [0.7.6](https://github.com/kosmojs/kosmo/compare/v0.7.5...v0.7.6) (2026-11-26)

### ⚠ BREAKING CHANGES

* ~/ prefix replaced by @/

### Code Refactoring

* @/ is the new prefix for source folder ([32f2d65](https://github.com/kosmojs/kosmo/commit/32f2d65e7bc2126f39b4060337fec591df748bd7))

## [0.7.5](https://github.com/kosmojs/kosmo/compare/v0.7.4...v0.7.5) (2026-11-25)

### ⚠ BREAKING CHANGES

* @/ prefix replaced by #/

### Bug Fixes

* **ssr:** fix SSR redirects ([0233048](https://github.com/kosmojs/kosmo/commit/0233048e6d8532efb364dd769c6fbe1bd3045122))

### Code Refactoring

* #/ is the new root prefix ([89ca02d](https://github.com/kosmojs/kosmo/commit/89ca02ddd7d6baf2a7da5bd2e537884d81df37cd))

  #/    -> project root
  #src/ -> access any folder by name; #src/admin for ex.
  #lib/ -> derived code of a folder by name; #lib/admin

## [0.7.4](https://github.com/kosmojs/kosmo/compare/v0.7.3...v0.7.4) (2026-11-25)

### Code Refactoring

* **sidecar:** a sidecar is a folder block ([d52f267](https://github.com/kosmojs/kosmo/commit/d52f26703cbd63890d197a2bb5bd2773ceb30009))

  - sidecar/entry.ts and sidecar/run.ts, seeded when missing
  - config: { serve, test, viteConfig }
  - kosmo sidecar removed, kosmo folder gets --sidecar
  - tests under sidecar/, testing opt-in, *.{test,spec}.ts

### Improvements

* source folders starts with tests disabled by default ([54d77ec](https://github.com/kosmojs/kosmo/commit/54d77ec088cbf5c6b420d113f5dd30742773724d))
* **vitest:** load index.{test,spec}.ts files for http ([5841c1d](https://github.com/kosmojs/kosmo/commit/5841c1d2fe4be54b452fdb7931f2926b25277689))

  and *.{test,spec}.ts files for sidecars
* **vitest:** load tests defined in sidecar folders ([2b717d2](https://github.com/kosmojs/kosmo/commit/2b717d290ce93c9a9f4c4c111d5142c4fa795aae))

## [0.7.3](https://github.com/kosmojs/kosmo/compare/v0.7.2...v0.7.3) (2026-11-18)

### ⚠ BREAKING CHANGES

* **backend:** devSetup now imported from _/api:dev;
  import { devSetup } from "_/api:dev";

### Features

* **svelte,mdx:** client-side navigation via the Navigation API ([c71bc3a](https://github.com/kosmojs/kosmo/commit/c71bc3ad42d8880b0f2ced5d3824d699d262583e))

  One navigate listener intercepts links, back and forward and GET forms:
  shared layouts stay mounted, the page mounts anew,
  and a newer navigation aborts the older one through a loader signal.
  Adds navigate() to _/use and data-reload to opt a link out.

### Bug Fixes

* **solid:** fix preload on hover ([0ec5356](https://github.com/kosmojs/kosmo/commit/0ec53561678618282ec2a7fbead7455a8bc8f8e5))

### Code Refactoring

* **backend:** import app dynamically inside devSetup ([5b4eb09](https://github.com/kosmojs/kosmo/commit/5b4eb0971cf2ab9e6c922e3e378c10fac034968a))

  devSetup now imported from _/api:dev, and with app imported dynamically,
  dev.ts loads nothing app-related at top level.
* use relative paths in base tsconfig files ([9727087](https://github.com/kosmojs/kosmo/commit/9727087f40c49d6fedb270d74e5b6d68ff07595e))

  Fixes typings when var/lib files opened in an editor

## [0.7.2](https://github.com/kosmojs/kosmo/compare/v0.7.1...v0.7.2) (2026-11-16)

### ⚠ BREAKING CHANGES

* appFactory takes just a callback, no routes;
  devSetup takes a function returning the hooks, sync or async.

### Bug Fixes

* **cli:** fix exit handler; add Ctrl-D handler ([480e7ef](https://github.com/kosmojs/kosmo/commit/480e7ef2b85c7cc91063acc852ba96d6a319cbb1))

### Code Refactoring

* add [#src](https://github.com/kosmojs/kosmo/issues/src)/ and [#lib](https://github.com/kosmojs/kosmo/issues/lib)/ prefixes ([7599ef7](https://github.com/kosmojs/kosmo/commit/7599ef7d2e5b9fe3d40a39dce7829d7210e06962))

  also remove $/ prefix added in 0.6.10
* lazy-load backend routes ([92d1ff4](https://github.com/kosmojs/kosmo/commit/92d1ff44e4b21ae4df0261cefadf2fd2b7a64362))

  Each route is registered at start with its path and methods,
  and loaded by a middleware on its own first request, in dev and prod,
  so server start no longer grows with the number of routes.
* use oxc to resolve and parse types ([feea223](https://github.com/kosmojs/kosmo/commit/feea223686f636271532f4c3d25b88d5831cea08))

  Validation types are now read with oxc-parser and followed with
  oxc-resolver, replacing tfusion, ts-morph and the TypeScript type
  checker.

  - a full rebuild of 500+ routes takes about 3s, heavy routes no longer
  lag the dev server
  - type names resolve the way the editor does, built-in names included
  - schemas are stored as JSON Schema, which the OpenAPI generator imports
  as is

## [0.7.1](https://github.com/kosmojs/kosmo/compare/v0.7.0...v0.7.1) (2026-11-10)

### Bug Fixes

* address process leaking on restart ([d0d2704](https://github.com/kosmojs/kosmo/commit/d0d2704eb76738706e7d7ac01a9de92348730e45))

  Three ways a process could outlive its run:

  - dev: a reload could leave the previous API program running;
  reloads now run one at a time, check the saved code first, and await
  teardownHandler, which also runs on stop.
  - preview: dist/run.js reports readiness over IPC, and a runner ignoring
  SIGTERM is killed.
  - cli: the worker stops when the supervisor goes, on Ctrl-C or kill -9

## [0.7.0](https://github.com/kosmojs/kosmo/compare/v0.6.11...v0.7.0) (2026-11-09)

### Features

* **cli:** restart dev server on config / env files change ([d545cbf](https://github.com/kosmojs/kosmo/commit/d545cbf30f4630e765380b0a6addb5832872cb6c))
* load env files, the Vite way ([66a7438](https://github.com/kosmojs/kosmo/commit/66a743883724a90ae6fe6503c9ca940fdddd7122))

  Loads env files the way Vite does. The same files, .env, .env.local,
  .env.[mode] and .env.[mode].local, in the same order, with envDir and
  envPrefix working as expected.

### Bug Fixes

* **chassis:** fully seed every folder before build ([2bbb6e9](https://github.com/kosmojs/kosmo/commit/2bbb6e91198dd0e6e19193178c3cc50ce80b3cff))
* **chassis:** improve restarts handling ([cbcbfb5](https://github.com/kosmojs/kosmo/commit/cbcbfb5e071c74367684d5d3e5c28f4edbb8fda7))

  File watchers replaced on every Vite restart, leaving handlers bound to
  old watchers. The fix re-adds watchers after every restart.
* **koa:** fix HEAD handler to execute wherever it is placed ([f0fb077](https://github.com/kosmojs/kosmo/commit/f0fb077ce4809b409cc9b4f8a68b227e15d908c7))

  @koa/router registers every GET route for HEAD as well, and tries routes
  in the order they were registered. Handlers were registered in the order
  they were defined, so the GET above answered every HEAD request, and the
  HEAD handler never ran.
* **sidecars:** add env plugin; call teardown ([97c4d86](https://github.com/kosmojs/kosmo/commit/97c4d86290e4fd0c036c832c1988cca89f3d1fac))
* **types:** fix typing for routes where a splat followed by a required param or static segment ([fa40c57](https://github.com/kosmojs/kosmo/commit/fa40c57b29a672b445d25f814f92521478351892))

### Improvements

* **chassis:** HMR no more listen on a random port ([0e312c5](https://github.com/kosmojs/kosmo/commit/0e312c516bc51daf433a15552f24168d53926b59))

  It now listen on the dev port, reachable behind a reverse proxy.
* **routing:** support splat/optional params as first segment ([bb758eb](https://github.com/kosmojs/kosmo/commit/bb758eb40f156b3e460c1ddbeb835d7b3ed3bf32))

  An API route that starts with a splat or an optional param, say
  {...path}/index.ts or {id}/index.ts, only ever matched the base itself.
  With the API at /api, /api/users was a 404.
* **validation:** reject extra fields ([003e14f](https://github.com/kosmojs/kosmo/commit/003e14f264cc0f7c3c6f6ac240763f66aa0b31de))

  Object schemas accepted fields the type does not declare, and passed
  them through to the handler. A handler handing the payload on to the
  database would write those too, e.g. a `role` the client added.
  Undeclared fields now fail validation, like missing or mistyped ones do.

## [0.6.11](https://github.com/kosmojs/kosmo/compare/v0.6.10...v0.6.11) (2026-11-04)

### Bug Fixes

* **vite:** resolve $/ imports in the tsconfigPaths plugin ([5e4b7ea](https://github.com/kosmojs/kosmo/commit/5e4b7ea295ec57cc7c1531bf0b669d6719ece728))

  Seeded into tsconfig paths in v0.6.10 but missing from the plugin,
  breaking the dev server and Vue builds. Also added relevant integration
  tests.

## [0.6.10](https://github.com/kosmojs/kosmo/compare/v0.6.9...v0.6.10) (2026-11-04)

### Features

* add $/ prefix for importing stuff from var/lib without hardcoding the path ([728e637](https://github.com/kosmojs/kosmo/commit/728e637e04ee632f9ed78f705a17430ef46717fe))
* templates for layouts and use.ts ([7ca5dc2](https://github.com/kosmojs/kosmo/commit/7ca5dc206b1fd5b399eb4b3f7df5f37d146f14fc))

  the function now receives the resolved entry, { kind, entry }, and
  returns the template, or undefined to keep the built-in one.

### Bug Fixes

* **seed:** set base/backendBase to a string rather than to undefined ([8deccbc](https://github.com/kosmojs/kosmo/commit/8deccbc7f771efebe208dc62b15be4f0ffa44539))

  When no frontend opted (or no base provided), base was set to undefined
  in _/core/config, breaking type checking. Same for backend.
* **vitest:** fix globbing to include only relevant tests ([1a2c0bf](https://github.com/kosmojs/kosmo/commit/1a2c0bff3f2e42b8e7916947b9783e48bdc04ccc))
* **vitest:** fix typing for pages harness ([3ca95f3](https://github.com/kosmojs/kosmo/commit/3ca95f3cf77a5e0f5f61590865adf09ec72686b1))

## [0.6.9](https://github.com/kosmojs/kosmo/compare/v0.6.8...v0.6.9) (2026-11-02)

### Features

* **vitest:** add frontend.test.ssr option ([ebcfb5c](https://github.com/kosmojs/kosmo/commit/ebcfb5c31938059949cbc35272f7f1964cfc4ebe))

  Serves an SSR-enabled folder with SSR in the frontend harness,
  so tests can assert on server-rendered HTML without a browser.
  Defaults to false.

### Bug Fixes

* **vue:** fix hydration ([36dcf17](https://github.com/kosmojs/kosmo/commit/36dcf170242304216bf8a4fd1ebb48f287fdeb9d))

  On hydration, app should be created via createSSRApp. If created via
  createApp, component.mount(root, true) silently drop the true flag and
  renders from scratch.
* **vue:** fix router to match root route with optional only params ([7acf124](https://github.com/kosmojs/kosmo/commit/7acf1243083eb0bf505e8fefff2fb80c70f4004f))

  A top-level route made of optional params only compiles to an empty path
  when the params are absent, and with the router-wide `strict: true`
  vue-router no longer matches it against "/". Relax strictness for that
  route only (per-record option), so ranking of every other route stays
  strict.

## [0.6.8](https://github.com/kosmojs/kosmo/compare/v0.6.7...v0.6.8) (2026-10-30)

### Bug Fixes

* **fetch:** skip body parsing on bodyless statuses ([3fb144e](https://github.com/kosmojs/kosmo/commit/3fb144e11455264c4a53fb70a35f0cfdc2897e26))

### Improvements

* guess response mode from content type ([94a8526](https://github.com/kosmojs/kosmo/commit/94a8526505fac64f0113fb06484b90f0be91f249))

## [0.6.7](https://github.com/kosmojs/kosmo/compare/v0.6.6...v0.6.7) (2026-10-29)

### Bug Fixes

* **fetch:** skip body parsing if body is null ([983bd80](https://github.com/kosmojs/kosmo/commit/983bd80c3db0af10abd8005c56dd06123bd97c52))
* **parametrize:** normalize double slashes ([41096fb](https://github.com/kosmojs/kosmo/commit/41096fb399f5d6102dd860848aa29832f7344e0a))

### Improvements

* **dist/run.js:** use default host when no host given ([3ab9942](https://github.com/kosmojs/kosmo/commit/3ab9942dd61ad99919ca511c92340523cacc3ac4))

  with no host given, the server listens on all interfaces, which is not
  desirable

## [0.6.6](https://github.com/kosmojs/kosmo/compare/v0.6.5...v0.6.6) (2026-10-28)

### Bug Fixes

* dist/run.js without --host ([a8a4421](https://github.com/kosmojs/kosmo/commit/a8a4421f7c9c103d0de2c9dc4ee165c04840a281))
* **fetch/join:** keep root and URL schemes intact ([55330ac](https://github.com/kosmojs/kosmo/commit/55330ace5ca8528eb800842648676d962ef700b5))

  join now joins all args first and normalizes the result once: repeated
  slashes collapse to one, except a leading scheme:// (so http:// and
  file:/// survive), and a trailing slash is dropped unless it is the
  whole path.
* route path() no longer adds base twice ([6171060](https://github.com/kosmojs/kosmo/commit/6171060978bc3612cafb9286aa6ae2a4e5b59e83))

  toPath is compiled with base, so parametrize() output already starts
  with it; path() then joined a prefix on top. With a non-root base, e.g.
  "/front", every Link resolved to /front/front/...:
* **vue-generator:** correctly detect paths starting with <base>/ ([470aaab](https://github.com/kosmojs/kosmo/commit/470aaaba686d5eeb23fcf6debf40a406d75eb566))

## [0.6.5](https://github.com/kosmojs/kosmo/compare/v0.6.4...v0.6.5) (2026-10-27)

### Bug Fixes

* add var/lib exclusion to seeded gitignore ([b078846](https://github.com/kosmojs/kosmo/commit/b078846ba10d8751f3bc0cd552e6d55636d8e9a2))
* aliases answer the same everywhere ([c975107](https://github.com/kosmojs/kosmo/commit/c975107df68023c00ff54bff4150dfc36ed4454d))
* correctly handle static files with spaces in their names ([0c9320a](https://github.com/kosmojs/kosmo/commit/0c9320af696bb04cb535ec47b32e98da1dd8dc34))

### Improvements

* removeDerivedFiles after route deleted ([3894459](https://github.com/kosmojs/kosmo/commit/3894459525134b35316b1bbfcfaebcfc1136b5cc))

## [0.6.4](https://github.com/kosmojs/kosmo/compare/v0.6.3...v0.6.4) (2026-10-24)

### Improvements

* add a default page and a default route on folder creation ([714f170](https://github.com/kosmojs/kosmo/commit/714f170cb0fe4f7b1cc1d44eb5f2c71cd072368f))
* move lib/ into var/ ([cd47db3](https://github.com/kosmojs/kosmo/commit/cd47db3758a6cbe64a5f63a29ed73fc233b76ef8))

## [0.6.3](https://github.com/kosmojs/kosmo/compare/v0.6.2...v0.6.3) (2026-10-11)

### Code Refactoring

* **cli:** ask for fodler name interactively or provide --name flag ([982e79a](https://github.com/kosmojs/kosmo/commit/982e79a9ee5a727cb4fc23e6d904269913c6df85))
* **create:** ask for project name interactively or provide --name flag ([c02e82e](https://github.com/kosmojs/kosmo/commit/c02e82e3be81e15a5552a1132202558e0436d9f2))

## [0.6.2](https://github.com/kosmojs/kosmo/compare/v0.6.1...v0.6.2) (2026-10-10)

## [0.6.1](https://github.com/kosmojs/kosmo/compare/v0.6.0...v0.6.1) (2026-10-10)

## [0.6.0](https://github.com/kosmojs/kosmo/compare/v0.5.2...v0.6.0) (2026-10-10)

### Features

* implement Vitest integration to facilitate testing workflow ([2b60098](https://github.com/kosmojs/kosmo/commit/2b600981fd31fab62a055da0c8ac0054370b9f4e))

### Bug Fixes

* accept host option wherever it is relevant ([9dfd619](https://github.com/kosmojs/kosmo/commit/9dfd6194d3b9ed61cb93a9c514521a08ebe446fa))
* **run.js:** correctly detect when it is invoked directly ([b6d42f9](https://github.com/kosmojs/kosmo/commit/b6d42f98a32c5754cab43e3ee8848eec8e7780e1))

### Code Refactoring

* **config:** replace devPort/previewPort with kosmo.devHost/PreviewHost in package.json ([f1148a3](https://github.com/kosmojs/kosmo/commit/f1148a3623a972fd5146c93df67a915f2ce6ba7c))

  all kosmo-related keys goes under kosmo key now
* **core:** resolve virtualModules based on command ([98c376a](https://github.com/kosmojs/kosmo/commit/98c376a24dc612b01ff385b9d40fbd014bea4af9))
* **defineGeneratorFactory:** require both projectSettings and sourceFolder ([a7f62e4](https://github.com/kosmojs/kosmo/commit/a7f62e40dd751ef781c055bfd474bda027655c47))

  - add resolveHostAddress helper
  - revamp findFreePortRange
  - introduce varDir
* **dev:** a more robust way to find free ports range ([9c1dd7c](https://github.com/kosmojs/kosmo/commit/9c1dd7ccb79d47536f772444abe60346486342de))
* enable testing by default ([a4eb696](https://github.com/kosmojs/kosmo/commit/a4eb6962e324893bc5678a0b18c1d86826c7f16d))
* **fetch:** move virtual module to core generator; move createDispatch to core package ([25739ac](https://github.com/kosmojs/kosmo/commit/25739ac6e845b2fbd322fe311c5f0b814f4c05a2))
* **h3:** fix path patterns to work with rou3 v1 ([180a7b9](https://github.com/kosmojs/kosmo/commit/180a7b90021ed59e072d67100116182195deae81))
* **RoutePathMethods:** do not require params arg for routes without params ([a215064](https://github.com/kosmojs/kosmo/commit/a215064c13fac3067c0d50f9f4946543bb3b0e56))
* **vitest:** loadConfig require root; provide findFreePortRange and resolveHostAddress ([cee023a](https://github.com/kosmojs/kosmo/commit/cee023ae40308056432802384e096aaa6f0f048d))

### Improvements

* **core-generator:** add source folder name to core config ([b580164](https://github.com/kosmojs/kosmo/commit/b58016497d130172d2bc3f06c2e8a550e5df81ba))

## [0.5.2](https://github.com/kosmojs/kosmo/compare/v0.5.0...v0.5.2) (2026-09-21)

### Features

* **backend:** add edge middleware slot to run before validation ([868bae2](https://github.com/kosmojs/kosmo/commit/868bae2412e4dac3df19d153623f4054aec26908))
* **sidecar:** a source folder that builds a standalone process ([7ae57d2](https://github.com/kosmojs/kosmo/commit/7ae57d22591c4b73f67637163ac2c62117279670))

### Code Refactoring

* **backend:** place UseSlots interface into _/api module ([8535c7b](https://github.com/kosmojs/kosmo/commit/8535c7b7bb9fc4bf5b32c32e41e521c47e8b51e7))

  also fix a bug in routes template that disable validation
  unconditionally
* **cli/typecheck:** check project root; do not exit on first error ([878ffac](https://github.com/kosmojs/kosmo/commit/878ffac6d00664856d8cc295088f9252c5907bca))
* **cli:** rename createSourceFolder to createHTTPFolder ([b86eb12](https://github.com/kosmojs/kosmo/commit/b86eb127a4e032068554fc04693c108e47ae43f4))
* **config:** make fetch a top level option ([70b45f3](https://github.com/kosmojs/kosmo/commit/70b45f3012b17e340491210c553a0e9484cf3522))
* **core/fetch:** allow prefix as option ([f034597](https://github.com/kosmojs/kosmo/commit/f0345972f5d1b102d3f8652e0f1359f8535fdf71))
* defineConfig return config and generators ([e7fc7a6](https://github.com/kosmojs/kosmo/commit/e7fc7a6ca905b7cd47337c47d7ba78270dac11a1))
* move checkDependencies to cli ([1f42134](https://github.com/kosmojs/kosmo/commit/1f42134d06afc6162c4351bdf8cc7d34adedb1fd))
* move createProject to create ([3c4385e](https://github.com/kosmojs/kosmo/commit/3c4385eb72884717be0083d1776b48c0ff1eef0a))
* move formatCode to lib ([d20665f](https://github.com/kosmojs/kosmo/commit/d20665fe1e8a5e19e8ee5e0176aef79c7504dd40))
* move generateTsconfig to lib ([f9cf6e3](https://github.com/kosmojs/kosmo/commit/f9cf6e3777e67c9932ba66938a79ac177d2a00cb))
* rename generators start method to seed ([cb73013](https://github.com/kosmojs/kosmo/commit/cb730138aea7ffe966560c0a874845965141a0b4))
* ship root tsconfig with a minimal `include` option ([8b0746b](https://github.com/kosmojs/kosmo/commit/8b0746bc83284a058e17be29f09cacd92e052b11))
* update SourceFolderManifest - move ssr option into frontend ([d08eab1](https://github.com/kosmojs/kosmo/commit/d08eab12f755107b3c60425b2eff82ef59b0cb81))

### Improvements

* add typecheck option to allow skip folder check ([16def21](https://github.com/kosmojs/kosmo/commit/16def215106fa467ab9fa1c1184b04876cb70585))
* **create:** set frontend.base=/ and backend.base=/api on newly created projects ([37d3ffa](https://github.com/kosmojs/kosmo/commit/37d3ffa44145288808704be8f3e36409e3567a3c))
* **dist/run.js:** serve only folders with a manifest file ([1c3fcf6](https://github.com/kosmojs/kosmo/commit/1c3fcf657878c01c6186e5fa100cf829fb338736))

## [0.5.0](https://github.com/kosmojs/kosmo/compare/v0.4.4...v0.5.0) (2026-09-09)

### ⚠ BREAKING CHANGES

* declarative syntax for kosmo.config.ts

### Bug Fixes

* **backend:** normalize route path ([efa395d](https://github.com/kosmojs/kosmo/commit/efa395d36fb60b281c9b58dc28f3c7c981f46f16))
* **backend:** uniform alias matching across dev server, backend server and dist/run.js ([ab39d92](https://github.com/kosmojs/kosmo/commit/ab39d92bcef598d3dd1255e1eb2876d2dac3ee78))
* **mdx-generator:** dependencies needed on prod/CI for SSR/SSG ([a68badb](https://github.com/kosmojs/kosmo/commit/a68badb482f4866d12eaf9ea2f23fe93cb3bd028))
* pottential path matching issues due to loose prefix checking ([d74e5d4](https://github.com/kosmojs/kosmo/commit/d74e5d489b68974d2b0fe724fa54086573282496))
* **vue-generator:** use isomorphic join() method in router ([f05a5b5](https://github.com/kosmojs/kosmo/commit/f05a5b5c5459838089a178573531aaf7b127e6c5))

  to avoid node internals leaking in browser

### Code Refactoring

* declarative syntax for kosmo.config.ts ([796cf76](https://github.com/kosmojs/kosmo/commit/796cf763ea229958d7a6cd4a72f5c0877d7ad743))

### Improvements

* **cli:** ask for SSR/SSG/TSQ only if a framework selected ([c928f33](https://github.com/kosmojs/kosmo/commit/c928f3339f23f5045a30b593f642ae768b9c429e))
* **core-generator:** sort routes to get deterministic derived files ([c65ec23](https://github.com/kosmojs/kosmo/commit/c65ec23d4a6b87db7016b039008b09294552345f))

## [0.4.4](https://github.com/kosmojs/kosmo/compare/v0.4.3...v0.4.4) (2026-09-03)

### Features

* add preview command and a single-entry dist/run.js ([199ff9e](https://github.com/kosmojs/kosmo/commit/199ff9e6ad6cd755c705c0c10e3641d79f7ddc97))

  dist/run.js dispatches across every source folder in one process,
  routing by base + apiBase the way the dev server does: SSR folders
  render on the server, CSR folders are served as built static assets,
  API-only folders answer on their apiBase. It is built on node:http, so
  the same file runs unchanged under Bun and Deno.

  preview command builds the project, runs dist/run.js, and restarts it on
  change - the production build with a development loop. No HMR: a change
  triggers a full rebuild, so what preview serves is what production
  serves. It listens on previewPort, separate from devPort, so it can run
  alongside the dev server.
* add SSG support to all frameworks ([15ebe82](https://github.com/kosmojs/kosmo/commit/15ebe82aacfd9568443ca07ef5f4127cc9f281a6))

### Bug Fixes

* **cli:** add exec bit to bin script ([91fae79](https://github.com/kosmojs/kosmo/commit/91fae79374e74330760dc5f7110907602a48d858))
* **dev:** skip handlebars rendering for cache files ([7a9db4e](https://github.com/kosmojs/kosmo/commit/7a9db4e78cf28137ab4ec04e822abb3761ffa015))
* **routing:** resolve svelte/mdx routes by specificity, not segment count ([2cdc4bc](https://github.com/kosmojs/kosmo/commit/2cdc4bc298c3651bdc669e5ab07c84ab589af144))
* **solid:** keep adjacent optional params optional ([ba22948](https://github.com/kosmojs/kosmo/commit/ba229483c4160d7243a58ef8273e11c1f01c2165))

  The traverser demoted an optional param to required when the next token
  was optional/splat, so search/{query}/{page} compiled to
  search/:query/:page? and /search rendered the 404 page. solid-router
  expands adjacent optionals natively (/:a?/:b? -> /, /:a, /:a/:b);
  demotion remains only where it is needed - children carrying optional
  params in nested expansion.
* **ssr:** copy public/ dir into dist ([2d1e51b](https://github.com/kosmojs/kosmo/commit/2d1e51b9164ea895b64f4dec24a324073aced965))
* **types:** core-generator was using too restrictive types for normalizeParams and alike ([ad1fa7b](https://github.com/kosmojs/kosmo/commit/ad1fa7bce27a091fd40a2160223d15e6585c1f56))
* **types:** fetch-generator: adapted payloadTypes to new signature ([45b824c](https://github.com/kosmojs/kosmo/commit/45b824c28ca88a5ee62ace21a70b1b9d1275c501))

  when payloadTypes was reshaped, template was not updated accordingly

### Code Refactoring

* **cli:** insert coreGenerator dependencies same way as for other generators ([bd67929](https://github.com/kosmojs/kosmo/commit/bd67929493d7a49306c6a4f9178dfb7891c7bfb7))
* **dev:** refine defineConfig to return configured generators ([9dcbdac](https://github.com/kosmojs/kosmo/commit/9dcbdace3872e910e765047be66ef8292c35aa55))
* **dev:** use renderToFile when writing cache files to skip the write when nothing changed ([1513c1c](https://github.com/kosmojs/kosmo/commit/1513c1cba12940fd904086c75bb4c891e1a722f6))
* **lib:** optimize virtualModules plugin ([6c7ba4b](https://github.com/kosmojs/kosmo/commit/6c7ba4b9f01fde86f633895e510b04c5cbaa68fd))
* **lib:** revamp renderToFile to accept a render function ([f077a2b](https://github.com/kosmojs/kosmo/commit/f077a2b6f1ec1b5146a18fa9d15f6bf05948e9bd))
* replace KOSMO_PRODUCTION_BUILD defined var with a virtual module ([3fd4f68](https://github.com/kosmojs/kosmo/commit/3fd4f6859da7f7a47d9a777a5e0182ab3b683aac))
* **solid-generator:** revamp renderToString to handle throwing in sync components ([ab5f7e0](https://github.com/kosmojs/kosmo/commit/ab5f7e08111724bc52a5ad02d10a0901069750f6))
* **ssg:** fail the build if any page failed to render ([a2cf3e2](https://github.com/kosmojs/kosmo/commit/a2cf3e2bbb80b9a56fdb6fb0cf33c2e0b20a03d8))
* **ssr:** implement onError hook as a way to react on render error events ([a2ac020](https://github.com/kosmojs/kosmo/commit/a2ac02049537f81db36cb93d221cd7ec0c8f297b))
* use virtual namespace to swap the content of env-aware modules ([ebaad27](https://github.com/kosmojs/kosmo/commit/ebaad279e27eda45e3eecc77403068c7533c8691))

### Improvements

* **cli:** ask about SSG only if SSR enabled ([feed48b](https://github.com/kosmojs/kosmo/commit/feed48b798ce8e6514c14c368aac6dfa410d2468))
* **core-generator:** use relative path for backend-app virtual module ([5c4e950](https://github.com/kosmojs/kosmo/commit/5c4e950abfea134aa3b8d4f9ee86ac87346322a1))

## [0.4.3](https://github.com/kosmojs/kosmo/compare/v0.4.2...v0.4.3) (2026-08-29)

### Bug Fixes

* **backend:** return 405 if HTTP method is not implemented ([fa4358d](https://github.com/kosmojs/kosmo/commit/fa4358d50a8db7c3c25ab946671cf3a22a65ed03))
* **backend:** serve HEAD via sibling GET handler with GET validation schemas ([7cdfcb1](https://github.com/kosmojs/kosmo/commit/7cdfcb10a873fc63710acbca375e07f65f938a5e))

  backends now wire HEAD into the sibling GET handler and alias
  HEAD to GET when selecting validation schemas, so HEAD mirrors GET's
  status as RFC 9110 prescribes: 200 on valid requests, 400 on validation
  failures, body discarded per protocol.
* **backend:** validate only 2xx responses ([f61572d](https://github.com/kosmojs/kosmo/commit/f61572d4b3d1c23157c1c2e7826e46313cd2a391))
* **core-generator:** import ValidationSchemas from correct path ([40edc73](https://github.com/kosmojs/kosmo/commit/40edc733dfb54539a2dcc60e524e76e91e7e2679))
* **fetch-generator:** deploy only supported request methods ([e1d9106](https://github.com/kosmojs/kosmo/commit/e1d9106e84ef46bb21da1b08d15629d28ae7c73a))
* **fetch-generator:** ignore non-2xx response types ([28ac480](https://github.com/kosmojs/kosmo/commit/28ac48036ce80d38c673897706494d1b04568b91))

  providing non-2xx types to fetch clients is meaningless/confusing.
* **h3-generator:** serve HEAD through the sibling GET handler ([9b58091](https://github.com/kosmojs/kosmo/commit/9b5809184bc13222bc4fc5de543be13187297aee))

  HEAD requests on GET routes were answered by a synthetic handler
  returning an empty 200 without ever invoking the route.
  Register HEAD against the sibling GET handler instead, matching the
  HEAD-via-GET dispatch hono and koa provide natively.
* **hono-generator:** catch body parsing error on response validation ([2dbfe3f](https://github.com/kosmojs/kosmo/commit/2dbfe3f2887f17f5b70ca53dddb95441bc899459))
* **types:** safely compare base against a string ([1d01d47](https://github.com/kosmojs/kosmo/commit/1d01d47ff8258eb9f0d3b18054784887df5ec551))

### Code Refactoring

* **cli:** do not deploy index.html; deploy a default favicon ([f0f7c86](https://github.com/kosmojs/kosmo/commit/f0f7c86baf63d8c95766d19949c36ccf9911a29c))
* **cli:** use default folder name/base at project creation ([b12d10d](https://github.com/kosmojs/kosmo/commit/b12d10dab4eaadc207d10371a636280fef65a9ff))

  also added --no-framework/--no-backend flags
* **core-generator:** deploy default index.html file; generators may override as needed ([dc83d53](https://github.com/kosmojs/kosmo/commit/dc83d53ccd4656d3fefdd9028b34a96e94ff065f))
* **dev:** skip client build/serve if no frontend generator ([6916583](https://github.com/kosmojs/kosmo/commit/6916583b55e2e88f0eb44eb17ebaa61802852d58))
* **koa-generator:** use middleware for error handling ([6874449](https://github.com/kosmojs/kosmo/commit/6874449b40a97190ec214e57aa09e372f16190d5))

  was a mistake to switch to app.on("error", handler); this is a pure
  informative event handler for logging purposes, can not set status/body.
* **ssr:** drop <!--app-head--> placeholder ([7cd11a3](https://github.com/kosmojs/kosmo/commit/7cd11a390129596d0be6e6dd060e163d918bb2f8))
* **typebox-generator:** better handling for union errors ([1555bff](https://github.com/kosmojs/kosmo/commit/1555bff10fbf5bc9eaed57d6cf99776c80c3a938))

### Improvements

* **create:** allow create projects without a source folder ([b998962](https://github.com/kosmojs/kosmo/commit/b998962c756d3f3a6b7ca96c91914cc066291a96))

  also fix cli integration tests

## [0.4.2](https://github.com/kosmojs/kosmo/compare/v0.4.1...v0.4.2) (2026-08-24)

### Features

* allow boolean in query validation target ([9cdd94a](https://github.com/kosmojs/kosmo/commit/9cdd94a991ca0c54e66dfa35b3536f2378999852))

  Only literal "true"/"false" are recognized as valid values.
  `GET<{ query: { enabled?: boolean } }>` validates requests like
  `?enabled=true`
  `?enabled=false`
  Values like on/off/1/0 are rejected.
* **cli:** add typecheck command ([f0bfcf6](https://github.com/kosmojs/kosmo/commit/f0bfcf646cad16d869f296271d5ad3d803c17dee))

  One command to typecheck all folders or just specified one(s).

### Bug Fixes

* **backend:** cascadingMiddleware was missing Override type ([198def8](https://github.com/kosmojs/kosmo/commit/198def806a6f1b259693634f4683c3ae74f60c9e))
* **isNumericTypeNode:** consider numeric literals, signed or not, and unions of numeric literals ([409484b](https://github.com/kosmojs/kosmo/commit/409484bac6a9eecac47cc749e8605019470a4757))
* **mdx-generator:** add jsx:preserve ([86236dc](https://github.com/kosmojs/kosmo/commit/86236dc4d02dada6a26c6aeb9134eec87486fd55))
* **mdx-generator:** mdx folders need jsx:react-jsx in compilerOptions ([45db712](https://github.com/kosmojs/kosmo/commit/45db712b8e5b1dab3b836652340c48bc9c3cd669))
* **types:** solid renderToStream ([d060c43](https://github.com/kosmojs/kosmo/commit/d060c43e41b528e9f94ccd98e8b9f351b60047d2))

### Improvements

* **core-generator:** tsconfig types vary based on installed dependencies ([3f9c510](https://github.com/kosmojs/kosmo/commit/3f9c51039f3bcf86f90f1ff89608bbcfa5834464))

## [0.4.1](https://github.com/kosmojs/kosmo/compare/v0.4.0...v0.4.1) (2026-08-22)

### Bug Fixes

* **core-generator:** apiRouteMap should use base as prefix ([41488e8](https://github.com/kosmojs/kosmo/commit/41488e83ec694ba84885e7b48ef13435d547fb2c))
* **dev:** prevent dev server from crash when a transiently-invalid module parsed ([70cc381](https://github.com/kosmojs/kosmo/commit/70cc381914d88e791735f922c0dab6005da40555))
* **generators:** handle created files beside updated ones ([37fc582](https://github.com/kosmojs/kosmo/commit/37fc582549468f33d42b8d581550bf637330df37))

  Watchers used to process updated files only. Fixed to also consider
  newly created files (git checkout, cp).
* **h3:** correctly resolve/validate response body and status ([c61d41a](https://github.com/kosmojs/kosmo/commit/c61d41a10fef8c25796ed0306106c67fb0f2bb53))
* **mdx-generator:** prioritize static routes over dynamic routes ([30097af](https://github.com/kosmojs/kosmo/commit/30097aff986a0fa1a1f5d03714e744ac5f194abc))

  Also match index route without a trailing slash.
* **svelte-generator:** prioritize static routes over dynamic routes ([26d046c](https://github.com/kosmojs/kosmo/commit/26d046ca579e057c2ec8f1ed2e98257156ca69b6))

  Also match index route without a trailing slash.
* **vue-generator:** strip the base from pushed paths ([25c0caa](https://github.com/kosmojs/kosmo/commit/25c0caa540f80f3167d808a16dbcee1cdc9a1e19))

### Code Refactoring

* **generators:** update route mapper's path method to take the prefix option ([d6a4f9c](https://github.com/kosmojs/kosmo/commit/d6a4f9cd0a304d9713bc20ed33b458f06710b454))

  Useful when path/href should be rendered without the base prefix, e.g.
  in Link compoenent, where router will add base prefix on its own.
  Also prefix can be a string when a custom prefix needed.
  Also ditch base method as redundant.

## [0.4.0](https://github.com/kosmojs/kosmo/compare/v0.3.0...v0.4.0) (2026-08-21)

### ⚠ BREAKING CHANGES

* **koa-generator:** register defaultErrorHandler via app.on("error") hook
* **koa-generator:** revamp app factory
* **hono-generator:** revamp app factory
* **koa-generator:** revamp server
* **hono-generator:** revamp server

### Features

* **backend:** add H3 as a supported backend framework ([d9c87b1](https://github.com/kosmojs/kosmo/commit/d9c87b1042a3472c6db0321ee13e03a3b36d3139))

  H3 joins Hono and Koa as a backend choice.

### Bug Fixes

* **cli:** wire dependencies declared by coreGenerator ([231668a](https://github.com/kosmojs/kosmo/commit/231668a13f265dba9d5dedf521a1433cff4f5d30))
* **hono-generator:** render correct import path for env.d.ts ([4df49fd](https://github.com/kosmojs/kosmo/commit/4df49fd0e0a6747ca087307ed3fa84ac83df4c5e))
* **koa-generator:** render correct import path for env.d.ts ([9f61a27](https://github.com/kosmojs/kosmo/commit/9f61a27fe9168f2a78bb44e9216711a948d4a9fd))

### Code Refactoring

* **hono-generator:** add debug option to app factory for routes inspection ([5fbf8c8](https://github.com/kosmojs/kosmo/commit/5fbf8c86bf66a241999feaa8f76889f78b4f5aa8))
* **hono-generator:** revamp app factory ([526fea7](https://github.com/kosmojs/kosmo/commit/526fea7317ae592f4378838fe15359dcd9e310b6))

  Updated app factory to take routes, optional app options, and a hook
  that provides created app and router for further setup.
* **hono-generator:** revamp server ([1a7f795](https://github.com/kosmojs/kosmo/commit/1a7f795f85d6a1467d358c165e9315ce28b7a7df))

  No more server factory; instead a serve method provided, that takes the
  app and optionally port/sock and onListen hook.
* **koa-generator:** add debug option to app factory for routes inspection ([6d41470](https://github.com/kosmojs/kosmo/commit/6d414709fbc652febcca51d2c5316d77109caf2e))
* **koa-generator:** register defaultErrorHandler via app.on("error") hook ([283e296](https://github.com/kosmojs/kosmo/commit/283e296447b1e269938acaf194bba718c7824ff1))

  defaultErrorHandler no more wired as a middleware; instead, it is
  registered via app.on("error") hook
* **koa-generator:** revamp app factory ([e4ffd76](https://github.com/kosmojs/kosmo/commit/e4ffd7686c7b04819328ecd75ff84190c29f9f68))

  Updated app factory to take routes, optional app options, and a hook
  that provides created app and router for further setup.
* **koa-generator:** revamp server ([060b268](https://github.com/kosmojs/kosmo/commit/060b2688c6d279bb16fb1ba3e5be7562542cc975))

  No more server factory; instead a serve method provided, that takes the
  app and optionally port/sock and onListen hook.
* unify apiRouteMapper, used by fetch and backend generators ([daa4b4b](https://github.com/kosmojs/kosmo/commit/daa4b4b143b0f74351c104741173a97c702e62d0))

## [0.3.0](https://github.com/kosmojs/kosmo/compare/v0.2.10...v0.3.0) (2026-08-15)

### ⚠ BREAKING CHANGES

* **ssr:** an SSR fetch failure now yields a CSR fallback (200)
  instead of a 500.
* **fetch:** fetch calls that previously resolved to undefined on a
  failed request now throw. Callers relying on the silent-undefined
  behavior must add try/catch or an error boundary.

### Features

* **ssr:** recover from SSR render failures by falling back to CSR ([a836c8d](https://github.com/kosmojs/kosmo/commit/a836c8d95336c98440e74e20fc3a6fdbab8c43ac))

  When SSR rendering throws (typically a rejected fetch), the server
  serves the client shell verbatim with a marker script instead of the
  failed output, letting CSR take over where error boundaries work
  uniformly.
  Streaming routes are excluded - a flushed shell can't be retracted.

### Bug Fixes

* **fetch-generator:** filter payload types by target ([ca241f6](https://github.com/kosmojs/kosmo/commit/ca241f6a8aca29c34d2103970aaab0eb6f03f7af))
* **fetch:** always throw on failure ([183e185](https://github.com/kosmojs/kosmo/commit/183e185bbd42cf0c35899c0af5424a7feb62bd7e))

  The client now throws on any failure: non-2xx responses and network/
  transport errors alike. Return type stays T (never T | undefined).
* **openapi:** keep collection routes with param-child siblings ([094ea95](https://github.com/kosmojs/kosmo/commit/094ea95880d186b69f7b19e4c272b1a1b3561371))

  The subsumption pruning in generateOpenAPISchema used a name-prefix
  string check to drop routes already covered by a more specific one.

  Replace the name check with a path-variation subset test: subsume a
  route only if some other route's generated variations are a superset
  of its own. This preserves the intended dedup (search/{type} is a true
  subset of search/{type}/{page} via the optional {page}) while keeping
  collection routes. Variations are precomputed once per route.
* **ssr:** preserve query string in the router during SSR ([64856ae](https://github.com/kosmojs/kosmo/commit/64856ae0dd943fd6850e0b7feaac5f29e10264ed))

  The per-framework SSR entries handed only url.pathname to the client
  router. On the server pass the router had no query string at all - so
  anything reading it (route matching, useSearchParams, loaders) saw it
  empty, while the client was fine since it defaults to the full
  location.href.
* **vue:** ship the hydration script in head on streamed SSR routes ([844adca](https://github.com/kosmojs/kosmo/commit/844adca50125939891cffda68d5d1451a15a0e1c))

  The Vue stream wrapper was appending the hydration script via a
  TransformStream flush() that runs only after the source stream fully
  flushes and closes.
  When the render errored mid-body the flush never ran, so the hydration
  script was lost and the client couldn't take over.

## [0.2.10](https://github.com/kosmojs/kosmo/compare/v0.2.9...v0.2.10) (2026-08-10)

### Bug Fixes

* correctly detect numeric params ([8425a04](https://github.com/kosmojs/kosmo/commit/8425a04ebca76ad239d89f81e04778bbdf624f0e))
* detect and coerce numeric properties in query validation target ([7443989](https://github.com/kosmojs/kosmo/commit/7443989fc134948f2b24e6bb8edf80e9522fed55))
* dev server routing ([5ed8e55](https://github.com/kosmojs/kosmo/commit/5ed8e55ed056b7789d7e061c96890197de32f889))

### Improvements

* **ast:** do not removeSourceFile ([bd0e9c5](https://github.com/kosmojs/kosmo/commit/bd0e9c516b169c646722b5f67c878d28e76115b1))

## [0.2.9](https://github.com/kosmojs/kosmo/compare/v0.2.8...v0.2.9) (2026-08-06)

## [0.2.8](https://github.com/kosmojs/kosmo/compare/v0.2.7...v0.2.8) (2026-08-06)

### Features

* add ssrBuild hook to run on ssr builds only ([12928a6](https://github.com/kosmojs/kosmo/commit/12928a61940eb60ccbc00587c3398ff1650bc3b9))
* tanstack query integration ([a56056b](https://github.com/kosmojs/kosmo/commit/a56056b7ae0e97b98d3e30d4bb6630061eab1db8))

### Bug Fixes

* **ssr-generator:** correctly detect css assets ([90b10c6](https://github.com/kosmojs/kosmo/commit/90b10c6a7e529ebebdb24afac861e167c06624ac))
* **types:** core/fetch - allow undefined transport ([a8bdc30](https://github.com/kosmojs/kosmo/commit/a8bdc302cb132070e653bf864bfdb910e7afcd10))

### Code Refactoring

* generators definition ([a138aa3](https://github.com/kosmojs/kosmo/commit/a138aa3ad1f1c3c49b5b6576f95e52010a52f6b8))
* **generators:** dependencies can take a function; refine defineGenerator ([56f6d11](https://github.com/kosmojs/kosmo/commit/56f6d11226812dbc46753b5b381ca774f20193d9))
* rename api slot to backend; rename BACKEND_FRAMEWORKS to BACKENDS ([46243d1](https://github.com/kosmojs/kosmo/commit/46243d18cf7b5bde1060cd3b89d74e31f922e4d1))
* wrap app in AppProvider ([c05a347](https://github.com/kosmojs/kosmo/commit/c05a347403d8352977d37470bf6846280ec08a69))

### Improvements

* **cli:** add vite as default dependency ([fc33fa7](https://github.com/kosmojs/kosmo/commit/fc33fa7f15bedb41fa4210a2979f33c4391defdb))
* **cli:** format config file ([f616e41](https://github.com/kosmojs/kosmo/commit/f616e416289b587639d656967c856e32c8e96815))
* move tsconfig generation to core-generator ([72ed660](https://github.com/kosmojs/kosmo/commit/72ed660105c1e99e10b6f17bd23a037238bfaecf))

## [0.2.7](https://github.com/kosmojs/kosmo/compare/v0.2.6...v0.2.7) (2026-07-31)

### Improvements

* jsx option per folder ([c7a755f](https://github.com/kosmojs/kosmo/commit/c7a755fc44434ca2442dfb831cd98bf54305141e))

## [0.2.6](https://github.com/kosmojs/kosmo/compare/v0.2.5...v0.2.6) (2026-07-31)

### Code Refactoring

* drop jsx:preserve from tsconfig ([bc50058](https://github.com/kosmojs/kosmo/commit/bc500587d4f8d7a438e93d2ed93143cd5b04060f))
* enable ssg on mdx folders only, by default ([9d7d91e](https://github.com/kosmojs/kosmo/commit/9d7d91ebb1e05e2f037d4d93d846c464901ba4f4))

## [0.2.5](https://github.com/kosmojs/kosmo/compare/v0.2.4...v0.2.5) (2026-07-30)

## [0.2.4](https://github.com/kosmojs/kosmo/compare/v0.2.3...v0.2.4) (2026-07-30)

## [0.2.3](https://github.com/kosmojs/kosmo/compare/v0.2.2...v0.2.3) (2026-07-30)

## [0.2.2](https://github.com/kosmojs/kosmo/compare/4db60b08c2ba004d0125bf19ffd38f7d4187ad72...v0.2.2) (2026-07-30)

### Features

* a vite plugin to add node: prefix to un-prefixed node imports ([880f61d](https://github.com/kosmojs/kosmo/commit/880f61d4e594efec8078895d66ca76f1aaacf788))
* add plugins and emitAssets options to api generators ([144c5af](https://github.com/kosmojs/kosmo/commit/144c5afdf7bf7b2ede7269e0458e94668979eae2))

  Expose `plugins` and `emitAssets` as backend-build options so apps can
  control Vite output without forking the generator.

  - plugins: extra Vite plugins applied only to backend builds
  - emitAssets: toggles build.ssrEmitAssets for ?url / asset-path imports;
    off by default since content-inlining imports (?raw, ?arraybuffer,
  etc.) need no emitted file

  When enabled, resolve assets at the call site via
  `new URL(asset, import.meta.url)` to keep paths relative to the emitting
  module and ?url typed as `string` across frontend/backend builds.
* add vue support ([cfb275a](https://github.com/kosmojs/kosmo/commit/cfb275a8969614edfc7133da1706515f9085a14f))
* allow generators to declare dependencies ([a6a7b56](https://github.com/kosmojs/kosmo/commit/a6a7b56e2b1266ba46c5b433c137e5bab9208883))

  cli and dev packages will inject declared dependencies accordingly
* **api:** add customizable error handler ([f222ca5](https://github.com/kosmojs/kosmo/commit/f222ca562abf5061de1d9fee1241cd190ce5e360))

  - refine route-level middleware implementation
  - refine route debug/inspect
* automatically inject middleware defined in use.ts files ([7a3a15f](https://github.com/kosmojs/kosmo/commit/7a3a15f86af2e3f7881289b0e432efa700e8ae0a))
* **create:** add SSR toggle ([7b18937](https://github.com/kosmojs/kosmo/commit/7b18937b2ee425f8d41fc4b733ef7872b8446830))
* **create:** create projects/folders in non-interactive mode ([d431f7f](https://github.com/kosmojs/kosmo/commit/d431f7f5dc37ae64fcb374abf2c154c5a973927d))
* customizable backend framework ([459c3c5](https://github.com/kosmojs/kosmo/commit/459c3c59204c4cd77f3939f68c02a4b73bb28cc7))

  or omit for client-only source folders
* define esbuild PRODUCTION_BUILD var ([02095b9](https://github.com/kosmojs/kosmo/commit/02095b9fccb616a12d17047c6f2931b26d4da625))
* **dev:** add cli cmd to run dev/build tasks easily ([9cb435e](https://github.com/kosmojs/kosmo/commit/9cb435e312ce1f1c40086bd25e03ad999f6eb686))
* **esbuilder:** add --external-exclude option and plugin ([99ae8ef](https://github.com/kosmojs/kosmo/commit/99ae8efda31a760a41174d56a108732c66aae811))

  allow to bundle given packages even though marked as external
* **hono-generator:** allow throw a tuple: [status: number, message?: string] ([306e890](https://github.com/kosmojs/kosmo/commit/306e89014580bcf2d17a0a0cb54402d20292e5fa))
* isomorphic fetch clients ([512a7de](https://github.com/kosmojs/kosmo/commit/512a7de9279f05f984c4d30a02ee9ca19e4d0d10))
* **koa-generator:** allow throw a tuple: [status: number, message?: string] ([ac0a326](https://github.com/kosmojs/kosmo/commit/ac0a3260b6e6c2bcd00389e27dab36f969516586))
* **mdx:** add mdx generator ([b032f71](https://github.com/kosmojs/kosmo/commit/b032f71ba76d881ed9f32246cfcb2f23db108868))
* **mdx:** export loader function to load data into {props.data} ([2c42732](https://github.com/kosmojs/kosmo/commit/2c42732948314a23281f0bd78a1499887d1c020f))
* **nested routes:** add react implementation ([1302d6f](https://github.com/kosmojs/kosmo/commit/1302d6f0d6dacb35d8241c94f5c5d90a382998c5))
* **nested routes:** add solid implementation ([93a30dd](https://github.com/kosmojs/kosmo/commit/93a30dd859442f2066fe9594f92bd6db68590c9a))
* **nested routes:** add vue implementation ([fa9dc4a](https://github.com/kosmojs/kosmo/commit/fa9dc4af8c73a64596941b495b26f6b6bcb7720b))
* **nested routes:** implement recursive traverser ([0cef859](https://github.com/kosmojs/kosmo/commit/0cef859f94c548fd5908ca13a4f9aa9432c340b7))
* **ssg:** add ssg generator ([8bcd6e4](https://github.com/kosmojs/kosmo/commit/8bcd6e4ea5619a12f7043b3a1b18079c7a99421a))
* **ssr:** extract and inline route-specific critical CSS at render time ([7624cb6](https://github.com/kosmojs/kosmo/commit/7624cb6721bf8994bb7056f7d48baca97278992f))
* svelte support ([cdb018d](https://github.com/kosmojs/kosmo/commit/cdb018d439d174b428b5b2279e29a8db077f72a7))

### Bug Fixes

* add @kosmojs/fetch as devDependency ([b6fd8f0](https://github.com/kosmojs/kosmo/commit/b6fd8f08e984e032b2d89d9e6d8bfafa823daf99))
* **api-generator:** correctly map params based on path-to-regexp patterns ([30c220c](https://github.com/kosmojs/kosmo/commit/30c220c545f63f95b4ec9cd031e02124b7a8849d))
* **chassis:** sort requestHandlers ([225d434](https://github.com/kosmojs/kosmo/commit/225d4346d72bc26d40ba04dc73a0dde4893113f9))
* **cli:** add esbuild jsx-related options to vite.config.ts for SolidJS folders ([bcf2fca](https://github.com/kosmojs/kosmo/commit/bcf2fca85d9eff20ba4898a8a8cc37f627aa45dc))
* **cli:** correctly detect optedFolders ([30b39a6](https://github.com/kosmojs/kosmo/commit/30b39a6fd5c00e88a45d73d2bf4727838e88eda5))
* **core:** add fetch as dependency ([31adb29](https://github.com/kosmojs/kosmo/commit/31adb2972b615bbdb5a32ba6ea9a51e56fe527b6))
* **create:** correct cmd to create a source folder ([ba3693a](https://github.com/kosmojs/kosmo/commit/ba3693a7cde8f56b4cef79ce032b55083ca8aa65))
* **create:** correct framework in interactive mode ([1432bd1](https://github.com/kosmojs/kosmo/commit/1432bd1ef4c1192d3dec00692f4c67d3c1a0ff9c))
* **dev:** add base to client server ([65ec512](https://github.com/kosmojs/kosmo/commit/65ec5128ab7a410650f236927ce535b8a046a655))
* **dev:** add event handlers to client server listeners ([71bd45a](https://github.com/kosmojs/kosmo/commit/71bd45a2aa94bcdb121c64bec56401c679c64a6a))
* **dev:** increment port by source folder ([16255a8](https://github.com/kosmojs/kosmo/commit/16255a8d74b5549aca23464e591f773239349903))
* **dev:** load stubGenerator as an external package ([4eca6f9](https://github.com/kosmojs/kosmo/commit/4eca6f9b1ad5cd586e0e83584aff9b577a396c67))
* **dev:** run workers for frontend-only source folders ([e4afdcd](https://github.com/kosmojs/kosmo/commit/e4afdcd20c931f5b826da37c08170f639035fcc4))
* do not wrap refined params ([ef2fef6](https://github.com/kosmojs/kosmo/commit/ef2fef6bcc33a886a406672ac824b79015a1d657))
* escape semicolon in route path ([0f09afc](https://github.com/kosmojs/kosmo/commit/0f09afc3c2ac0831f48f713edfbbf9a961db308c))
* **fetch-generator:** ditch namespaced imports ([b96a73c](https://github.com/kosmojs/kosmo/commit/b96a73c9c7cafd55a730a4dbaf2f2fb912191801))
* **fetch-generator:** export validationSchemas ([180ec86](https://github.com/kosmojs/kosmo/commit/180ec8693d483eb2f3b3049ecb12cfaec3190e9d))
* github workflow ([24b1c58](https://github.com/kosmojs/kosmo/commit/24b1c587a1ccd82b2dd95cb346ed341aba471668))
* github workflows ([b4fdb0a](https://github.com/kosmojs/kosmo/commit/b4fdb0a77ccceebe278b5406080494bd4f980e66))
* **hono-generator:** error handler typing ([3281e20](https://github.com/kosmojs/kosmo/commit/3281e2004ca15a0d4c2061a263535ac01849aeb5))
* import self with type json ([85387e6](https://github.com/kosmojs/kosmo/commit/85387e63a0b55a3c8399aeac09d488a9f5a039ff))
* **koa-generator:** ensure context extended only once ([fddfebd](https://github.com/kosmojs/kosmo/commit/fddfebd93c3acc7f13a36588801fbef30b026725))
* **koa-generator:** funcName for use wrappers ([f3abb0b](https://github.com/kosmojs/kosmo/commit/f3abb0b77af6a5ec05298ff049a6645e5e4a2d28))
* layouts data fetch ([208ecca](https://github.com/kosmojs/kosmo/commit/208eccac7d2f958bb7522869a691791c63a0820c))
* **lib/tests:** add default types ([4f8a95a](https://github.com/kosmojs/kosmo/commit/4f8a95a6ad90e3d83abd58fb45370a683db6fdbc))
* **openapi:** drop routes that are subsumed by more specific ones ([163e3ca](https://github.com/kosmojs/kosmo/commit/163e3ca04a37dc9878329cc678d74212783bb3f8))
* **openapi:** use generic schema if no response body defined ([d11dbfd](https://github.com/kosmojs/kosmo/commit/d11dbfd1e1c1fd15acb66405f531d9de88605c61))
* **pathTokensFactory:** escape + ([3f909e2](https://github.com/kosmojs/kosmo/commit/3f909e21d4bad1eabc4fdba50b450a5746ec1a8f))
* react hydration issue ([0723d39](https://github.com/kosmojs/kosmo/commit/0723d39432a754ed476be3dec5d0f958cdb43635))
* **react-generator:** add jsxImportSource to pageSamples ([0fe7782](https://github.com/kosmojs/kosmo/commit/0fe7782994d70172a591104c69481c922fa00d0c))
* **react-generator:** Link component ([7a6c439](https://github.com/kosmojs/kosmo/commit/7a6c439890bc7aab19915fa5597506decf180eef))
* **react-generator:** ssrMode flag ([b5bcbe8](https://github.com/kosmojs/kosmo/commit/b5bcbe8375710a491df9375db455822ea4d018ac))
* read the installed package.json at runtime to get the actual version ([073ff89](https://github.com/kosmojs/kosmo/commit/073ff89e528cb415564f45ad8c5801f56458c577))
* **solid-generator:** add jsxImportSource to pageSamples ([24e967f](https://github.com/kosmojs/kosmo/commit/24e967f9bcd4c74a1412912239775478d96d987d))
* **solid-generator:** Link component ([23532cc](https://github.com/kosmojs/kosmo/commit/23532ccf0a724cc06618bd1ccbcce0a8d818942f))
* **solid-generator:** ssrMode flag ([92c9d5e](https://github.com/kosmojs/kosmo/commit/92c9d5e5e1b793826fe9b88860d318fb6aaeda10))
* **ssr-generator:** match route exactly for inlining critical css ([650b213](https://github.com/kosmojs/kosmo/commit/650b213c5534a959f63e32aebe4d63a532ccce89))
* **ssr-generator:** ssr assets filter ([a441e6c](https://github.com/kosmojs/kosmo/commit/a441e6cf3d3ecd1803671fa75f7cde53ecd373bc))
* **tests:** ignore npm_config_minimum_release_age ([aa49149](https://github.com/kosmojs/kosmo/commit/aa49149db251e329628db65382c20be2f78eecce))
* **vue-generator:** ssrMode flag ([3292a72](https://github.com/kosmojs/kosmo/commit/3292a720826d17dbff5a31c5cc051888886c1289))
* workspace deps ([fa67a94](https://github.com/kosmojs/kosmo/commit/fa67a94435d41d23c90a1604986f632ba0ada7c7))

### Reverts

* do not bundle, everything external ([330ffda](https://github.com/kosmojs/kosmo/commit/330ffda1ba2e12f5e0937be14f7e3eb64fa33620))

### Code Refactoring

* **api-generator:** build production server ([592a91b](https://github.com/kosmojs/kosmo/commit/592a91b726771da3c45f6898c725556e7a540d6b))
* **api:** default export should not expose ValidationError ([a596c4c](https://github.com/kosmojs/kosmo/commit/a596c4cebd165d25b722ba5070957d6654213666))

  rather exported by ./errors entrypoint
* **api:** move framework-specific logic to generators ([059d7b9](https://github.com/kosmojs/kosmo/commit/059d7b9e0ed340f1a60fa8a3c821d50b40fe6d47))

  api package should be framework agnostic
* **api:** provide createApp and createRouter helpers ([f36df71](https://github.com/kosmojs/kosmo/commit/f36df716d0efae1a4a69091381460b14416410dd))
* **api:** provide errors as a separate module ([5b83488](https://github.com/kosmojs/kosmo/commit/5b83488fc2239499428af45f79807a0c3310908e))
* better path mapping ([6076cda](https://github.com/kosmojs/kosmo/commit/6076cda10ace55d44ea086c05a6241bbbe857c77))
* **cli,create:** introduce kosmo.config.ts, drop vite config files ([fa1f40a](https://github.com/kosmojs/kosmo/commit/fa1f40aee20daaf8cc6501616b2501e80e79600a))
* **cli:** aliasPlugin will be inserted mandatorily, definePlugin is optional ([62991af](https://github.com/kosmojs/kosmo/commit/62991af6a6a7c6a662899217b0bc844130dfbb19))
* **cli:** handle backend-less source folders ([0af3a58](https://github.com/kosmojs/kosmo/commit/0af3a5872ad47a7a677266c5c6c219657fdf1be4))
* **config:** base is now required, can be a string or an env-keyed object ([7e03be9](https://github.com/kosmojs/kosmo/commit/7e03be92ac64b9270c18869a30ba9b28c5bc40ef))
* **config:** provide framework-specific tsconfig files ([1c2f11b](https://github.com/kosmojs/kosmo/commit/1c2f11b14f9adc69e878ab15617730f40306484b))
* **core:** move framework-specific implementation details to lib ([d340284](https://github.com/kosmojs/kosmo/commit/d340284732b98c21e01844087afeaa4fcddf5788))
* CSS on SSR are handled by Vite now ([aa089cb](https://github.com/kosmojs/kosmo/commit/aa089cbf0cf574f465e161b408a1692f48ec2fb4))
* decouple core generator into a separate package ([6536a58](https://github.com/kosmojs/kosmo/commit/6536a58a902376ded125c0cce1f52bf6329cb877))
* default export routerFactory ([4abc0a2](https://github.com/kosmojs/kosmo/commit/4abc0a2817da011c4eeec30ca4547f4c328d1202))
* **dev/alias-plugin:** use createTsconfigPaths for path mapping consistency ([1f05272](https://github.com/kosmojs/kosmo/commit/1f0527267904a68b7fd3b14c309877788fb86fad))
* **dev:** allow mixed path segments, use path-to-regexp for routing ([c754e14](https://github.com/kosmojs/kosmo/commit/c754e14ca312c42d53c42fc24cb38b07eacb2d20))
* **dev:** handle backend-less builds ([da866b8](https://github.com/kosmojs/kosmo/commit/da866b80072b2382533a41b1ce8c619ca4d9f03a))
* **dev:** init generators before start vite servers ([c0ae51d](https://github.com/kosmojs/kosmo/commit/c0ae51d9b35a2c17773b3bc321b3b201accd8da7))
* **devlib:** add command option ([ee60650](https://github.com/kosmojs/kosmo/commit/ee606503346c7b4f40a3e32c5a933c3c9e78d85b))
* **devlib:** add ssr defaults ([9f34aba](https://github.com/kosmojs/kosmo/commit/9f34abab73929f8a35281516374cab703cda51fe))
* **devlib:** add ssr generator kind ([a2a46a8](https://github.com/kosmojs/kosmo/commit/a2a46a81d539a6643934ebbe1630e2fbf0fb87d0))
* **devlib:** rename RouteResolverEntry to ResolvedEntry ([eb3d011](https://github.com/kosmojs/kosmo/commit/eb3d01198b3b24ae78e26df3c2639cfc49e4e4e0))

  rename importPath to importFile.
  add sortRoutes for packages to use same routes sorter
* **dev:** move routes helpers to a separate file ([9a1b11b](https://github.com/kosmojs/kosmo/commit/9a1b11b4fd189922d206f6410780da27e71361c4))
* **dev:** new pathResolver; refined generators api ([7c547ee](https://github.com/kosmojs/kosmo/commit/7c547eee984135dcef3181297a4acc0ab2e3aaa2))

  - watchHandler renamed to watch
  - added build handler
* **dev:** rename generator kind to slot ([7ee3dce](https://github.com/kosmojs/kosmo/commit/7ee3dcef4056f47f6d5d7abfe0837107ee8cc79e))
* **dev:** split into dev and lib packages ([416187e](https://github.com/kosmojs/kosmo/commit/416187ef64cf710c597b576ed0f98e9182918a87))
* **dev:** split isPageFile into isPageIndex and isPageLayout ([c2c425a](https://github.com/kosmojs/kosmo/commit/c2c425aad637f1488e52e4ed5e957aec26f5beed))
* **dev:** use cli from kosmojs package ([567c2d0](https://github.com/kosmojs/kosmo/commit/567c2d0904f141bd1392bd7e48c8f16bd9e0afb8))
* drop formatters ([dd5f5c6](https://github.com/kosmojs/kosmo/commit/dd5f5c60f58c623a836cd5969cb105391a641a88))
* drop multipart validation target ([0a2fbc7](https://github.com/kosmojs/kosmo/commit/0a2fbc72c396901a7d73699b88d40decb46837c8))

  use form for both url-encoded and multipart
* enhance generators ergonomics ([dd9b446](https://github.com/kosmojs/kosmo/commit/dd9b446fb219c38b8d0c2a86c5759ffb9920e3b7))
* enhance generators factories consistency ([fb3adc9](https://github.com/kosmojs/kosmo/commit/fb3adc9363c3cbb467034d19041e553494b74977))
* **esbuilder:** upgrade esbuild to 0.28 for imports with { type: "text" } ([5030226](https://github.com/kosmojs/kosmo/commit/5030226bd12daae08888e6353740e0b732e566ec))
* **fetch-generator:** do not validate metadata on client ([bf1771c](https://github.com/kosmojs/kosmo/commit/bf1771c39ac14e0a29d2a0469c61945b1d066f0b))
* **fetch-generator:** handle mixed path segments, use path-to-regexp for routing ([47dad82](https://github.com/kosmojs/kosmo/commit/47dad82e0fe80c47ea82680592071244cad34b2e))
* **fetch-generator:** use new pathResolver ([f3c943c](https://github.com/kosmojs/kosmo/commit/f3c943c567993b03daa30c2887e4e97af88491a5))
* **generators:** plugins provided by generators ([c7db95b](https://github.com/kosmojs/kosmo/commit/c7db95b092f60d8c9bc35f3e56706179e3303873))
* **integration tests:** handle mixed path segments, use path-to-regexp for routing ([c814fe3](https://github.com/kosmojs/kosmo/commit/c814fe36e969a2e4cc5080755b964068021b86e1))
* keep import paths clean ([23b00e5](https://github.com/kosmojs/kosmo/commit/23b00e5b9f232b2854b1812f5dfb53cc191309d7))
* **koa-generator:** handle mixed path segments, use path-to-regexp for routing ([86acf16](https://github.com/kosmojs/kosmo/commit/86acf16833d8fe1da97c311a0605f4ba34ca19c2))
* **koa-generator:** new architecture to handle framework-specific constructs ([6e55396](https://github.com/kosmojs/kosmo/commit/6e55396592510338bf8e381a02f736efce379e23))
* **koa-generator:** refine routeSources props and typing ([c152471](https://github.com/kosmojs/kosmo/commit/c1524711a2e86de056e6ea9915e15b6348af7b6b))
* **koa-generator:** simpler appFactory, ditch withQueryparser ([538435f](https://github.com/kosmojs/kosmo/commit/538435ffd0c4069d81f7a76302e427b6c08457f1))
* **koa-generator:** use path-to-regexp to extract path params ([8bcacba](https://github.com/kosmojs/kosmo/commit/8bcacba8b539bd6fd20542bd3cd948b99d71b01e))
* **lib:** routerFactory should create and return both router and app ([31798de](https://github.com/kosmojs/kosmo/commit/31798de289f2fb84fbfa74a2582045baef448dfd))
* **mdx-generator:** move framework-specific implementation details to lib ([12d1222](https://github.com/kosmojs/kosmo/commit/12d12227807a0948ed99b0f5bd02a63145fd8283))
* **mdx-generator:** use hooks to get loader data and frontmatter ([1e18f58](https://github.com/kosmojs/kosmo/commit/1e18f58675c91a57058814a7ad53e3e991a91ecd))
* merge devlib package into dev ([3918b15](https://github.com/kosmojs/kosmo/commit/3918b158bed0ef13abdc6a92fc798616f34f9408))
* merge multiple configs by priority ([2ee2615](https://github.com/kosmojs/kosmo/commit/2ee26152382edf5a1df946f19fa9c94d87121aea))
* move CLI entirely to dev package ([34a082e](https://github.com/kosmojs/kosmo/commit/34a082ee8affe6bea14e46b95b34749f17a04b4c))

  The kosmojs package is now only responsible for creating projects.
  Internal tasks like creating folders, running the dev server, and
  building for production are now handled by the dev package.
* move CLI functionality from dev package into cli ([d7556f4](https://github.com/kosmojs/kosmo/commit/d7556f416dc8f33c8004f78e4a3ef4422be84a4c))
* move defaults to core ([2cb705d](https://github.com/kosmojs/kosmo/commit/2cb705da948807fba2b04af5f7f87453d33027db))
* move SpinnerFactory to dev package ([5f6b21f](https://github.com/kosmojs/kosmo/commit/5f6b21f9ccdd340bcd36ea12f99bbafdca0f7286))

  generators should not use spinners directly
* move vite plugins to a separate package ([4e62508](https://github.com/kosmojs/kosmo/commit/4e625089f97e1f397cdbc5f8fe7d31b84a4ac6ed))
* multiple validation targets, on demand body parsers ([0754617](https://github.com/kosmojs/kosmo/commit/0754617c6e46d29fa7a09d920f470c0d28783223))

  instead of single payload target, allow specify json/form/multipart/raw
  request body schemas as well as query/headers/cookies request metadata
  schemas
* **openapi-generator:** handle mixed path segments, use path-to-regexp for routing ([efaf420](https://github.com/kosmojs/kosmo/commit/efaf4208da370c75ccb71988f91e7aee6b0c2399))
* **openapi-generator:** use new pathResolver ([f38ef0c](https://github.com/kosmojs/kosmo/commit/f38ef0cebfdd646d026afc86650f1b1e1bf8531a))
* per-framework render signature ([19cb11b](https://github.com/kosmojs/kosmo/commit/19cb11bdf3a0dde006ba059e5384edde0468b18e))
* **react-generator:** handle mixed path segments, use path-to-regexp for routing ([ba1a408](https://github.com/kosmojs/kosmo/commit/ba1a40857898b798709d7437c9fc93ea23770bf3))
* **react-generator:** move framework-specific implementation details to lib ([845b416](https://github.com/kosmojs/kosmo/commit/845b416f1998376a4b97b19db816e08252d570b0))
* **react-generator:** routerFactory should create and return both router and app ([5c9bde4](https://github.com/kosmojs/kosmo/commit/5c9bde46135b7697e5fef4d114732cdee71ede95))
* **react-generator:** use new pathResolver ([bff8968](https://github.com/kosmojs/kosmo/commit/bff8968bb5b830f569d87e62daec0785399705b7))
* **react:** generate separate routes for client and server ([2c2571a](https://github.com/kosmojs/kosmo/commit/2c2571a59233f26b330cd469b09b0f7d641c5d73))

  use static imports for server routes and lazy dynamic imports for client
* rename api-generator to koa-generator ([e0af45d](https://github.com/kosmojs/kosmo/commit/e0af45d69d16aafab2d9e9200045b0eefe76985e))
* rename ExtendT to UseT ([6b44a11](https://github.com/kosmojs/kosmo/commit/6b44a117e242f31551ddab4fbeec88b029d131ce))
* rename kosmojs to create-kosmo ([a808161](https://github.com/kosmojs/kosmo/commit/a80816123f06255551da91de19b70f9cd0668f50))
* **rename:** pageRouteMapperHelpers to pageRouteRenderHelpers; routeMap to linkMap ([bff8638](https://github.com/kosmojs/kosmo/commit/bff8638008b048631f61a558a2918cf262ecbff9))
* replace fs-extra with native functions ([8f03115](https://github.com/kosmojs/kosmo/commit/8f03115827d540221b4bc2000171f0d939a42827))
* replace import.meta.env.SSR with __KOSMO_SSR__ ([f48a416](https://github.com/kosmojs/kosmo/commit/f48a416dfbefd685de733a5520a9981a626ac998))
* revamp params definition syntax ([b7576fb](https://github.com/kosmojs/kosmo/commit/b7576fbf6704e3dd137f045adc918161f93946ae))

  [required], {optional}, {...splat}, {:name} for path-to-regexp patterns
* separate tsconfig for src and test ([c0bd724](https://github.com/kosmojs/kosmo/commit/c0bd7243056d32a70a7012081ddb91c664f17eb9))
* simplify routerFactory ([6956f30](https://github.com/kosmojs/kosmo/commit/6956f30bdbbe2b28ec883d765026975711d468e0))
* **solid-generator:** handle mixed path segments, use path-to-regexp for routing ([9a191bb](https://github.com/kosmojs/kosmo/commit/9a191bbcd7b72745de62eecda4cb12902bc69469))
* **solid-generator:** move framework-specific implementation details to lib ([124900c](https://github.com/kosmojs/kosmo/commit/124900c2bf3b2451d48d16a1f0f62dd043f3e5b4))
* **solid-generator:** routerFactory should create and return both router and app ([0e29b1a](https://github.com/kosmojs/kosmo/commit/0e29b1a57073a7debea9d4004fefe813e245b6f7))
* **solid-generator:** use new pathResolver ([8d2afd4](https://github.com/kosmojs/kosmo/commit/8d2afd426a4336409fe35954ddc6e148070ec498))
* **solid:** generate separate routes for client and server ([0fec8a8](https://github.com/kosmojs/kosmo/commit/0fec8a84fd591e6788915245feddce7aa0a6c1de))

  use static imports for server routes and lazy dynamic imports for client
* **ssr-generator:** add path-to-regexp as a generator dependency ([b484ac0](https://github.com/kosmojs/kosmo/commit/b484ac0aaaa6c82cbfca654a43d2c21abdede4a3))

  rather than bundle into build
* **ssr-generator:** critical css include css from layouts that wrap current route ([c95c89d](https://github.com/kosmojs/kosmo/commit/c95c89d14805801fee092aac168e4a6764f6287f))

  also bundle path-to-regexp as critical dependency
* **ssr-generator:** handle mixed path segments, use path-to-regexp for routing ([01bac9a](https://github.com/kosmojs/kosmo/commit/01bac9aba4707ed44d0fa6f85858db8148bf4833))
* **ssr-generator:** use new pathResolver ([1095cac](https://github.com/kosmojs/kosmo/commit/1095cac0a51d6861b58ba0e963a5cbb06e73d638))
* **test/integration:** use new pathResolver ([eb69856](https://github.com/kosmojs/kosmo/commit/eb698568d700c6888085cf03de8bc072ddbda184))
* **typebox-generator:** handle mixed path segments, use path-to-regexp for routing ([165f4fc](https://github.com/kosmojs/kosmo/commit/165f4fcc42f3652075ac24a45fcd7ef89822660f))
* **typebox-generator:** use new pathResolver ([4e9183e](https://github.com/kosmojs/kosmo/commit/4e9183eaaae9bc9f48ad32f1539e438b2673ddc1))
* use Hono for SSR; add 404 page ([80f539f](https://github.com/kosmojs/kosmo/commit/80f539f6ccf1bd88582e814bc6a39d34024a136b))
* use npx to create projects and npm task to create source folders ([2c3e78a](https://github.com/kosmojs/kosmo/commit/2c3e78ae601d54db9e55c5d39c3c5951ac5e4ef8))
* use vite for internal build ([521a25f](https://github.com/kosmojs/kosmo/commit/521a25fe2593542d2c17be557dcd223fb7c06f0a))

  - move generators to a separate folder
  - make generators private and bundle into dev package
  - set base in kosmo.config.ts, ditch config/index.ts
* **validation:** switch to new typebox api ([6c561b9](https://github.com/kosmojs/kosmo/commit/6c561b920158b775db3fd16590211d34e91dc549))
* **vue-generator:** handle mixed path segments, use path-to-regexp for routing ([09e0657](https://github.com/kosmojs/kosmo/commit/09e06579cdae0a0c5f70690c56fa72a1cc48666b))
* **vue-generator:** move framework-specific implementation details to lib ([08442a0](https://github.com/kosmojs/kosmo/commit/08442a055064f05c06087f20634af9d657ffd4f4))
* **vue-generator:** routerFactory should create and return both router and app ([a1ca0e4](https://github.com/kosmojs/kosmo/commit/a1ca0e422571072d7f886fbe41fbe7ab7b4b40e2))
* **vue-generator:** use new pathResolver ([f6ecf2e](https://github.com/kosmojs/kosmo/commit/f6ecf2e3481191806de7199ee2751712093ab026))
* **vue-generator:** useLoaderData accept a key; used to get data for layouts ([dc972d3](https://github.com/kosmojs/kosmo/commit/dc972d3a4ed3108a7f66988642eeed6ee271a9f4))
* **vue:** generate separate routes for client and server ([b7c0cb9](https://github.com/kosmojs/kosmo/commit/b7c0cb9428d73bcb2b428db7bedad4f153a14e34))

  use static imports for server routes and lazy dynamic imports for client
* **wsbuild:** handle bundled deps the explicit way ([d030b52](https://github.com/kosmojs/kosmo/commit/d030b527be0e53feb07ade876b1a283126203858))

### Improvements

* add pathPattern to RouteSource ([c007797](https://github.com/kosmojs/kosmo/commit/c0077975ed74a29ee522efaeb03212ad67ea10dd))
* api ServerFactory, expose getListenHandles and onListen ([20c348a](https://github.com/kosmojs/kosmo/commit/20c348a954b6ebebcdafcb0df2475d8dc1bb211e))
* bundle all dependencies into a self-contained file ([24ba04d](https://github.com/kosmojs/kosmo/commit/24ba04d480a70b73bc9034cf7154669d354b9dd6))
* **cli:** do not install vite on target project ([3a619d1](https://github.com/kosmojs/kosmo/commit/3a619d1d72789ae2ea596d2c09aea29693d863e7))
* **config:** update tsconfig files ([ccc8c41](https://github.com/kosmojs/kosmo/commit/ccc8c4192fa8750b8301de8268011e5870ec85a7))
* **core/fetch:** provide createHost helper ([701e831](https://github.com/kosmojs/kosmo/commit/701e83153aac8138a2b3df43f4c2c21f5cbe4ed6))
* **core:** implement HTTPError ([4acb78f](https://github.com/kosmojs/kosmo/commit/4acb78f70e338d3fb02e34fdd44ae6ad1cbd8b6a))
* **core:** SSROptions.assets path is now optional (for inline assets) ([2dcb88c](https://github.com/kosmojs/kosmo/commit/2dcb88ce622a4e1c41c6a2bbae7fbe85ec20b034))
* **create:** default dist folder ([8d5fa54](https://github.com/kosmojs/kosmo/commit/8d5fa548480faca89010af590fe68ec330fa8958))
* **create:** use compilerOptions.jsx.preserve regardless framework ([4db60b0](https://github.com/kosmojs/kosmo/commit/4db60b08c2ba004d0125bf19ffd38f7d4187ad72))
* detect early invalid route patterns ([fd59fc0](https://github.com/kosmojs/kosmo/commit/fd59fc07e6eb9b3b9f124e11132b167e07dce63a))
* **devlib/render:** allow handlebars partials/helpers ([7a51e09](https://github.com/kosmojs/kosmo/commit/7a51e09e948c662a2e7b5001311b4414298966cb))
* **devlib:** add entryDir, remove ssrDir ([48c3016](https://github.com/kosmojs/kosmo/commit/48c301603e50b4a4a8c0e98da7b73603eadbe70e))
* **devlib:** add SSRFactory ([525e8ae](https://github.com/kosmojs/kosmo/commit/525e8ae560c6b4e4252b246b59598e460b80c7b3))
* enable preload on ssr by default ([fe8ea00](https://github.com/kosmojs/kosmo/commit/fe8ea00cd96bd7f54cd625a6c7d938c27bc469fe))
* **fetch-generator:** allow unwrap option ([4d5a341](https://github.com/kosmojs/kosmo/commit/4d5a34141ba4df4447e499fe142c44ad0b42a18b))
* **generators/ssg-generator:** use tsconfigPaths plugin ([96df461](https://github.com/kosmojs/kosmo/commit/96df461b99bc8118fc02587dd778312adfa35405))
* **hono-generator:** update server to run nativelly on Node/Deno/Bun ([7311ca7](https://github.com/kosmojs/kosmo/commit/7311ca770581d87e1ccb07e73310b0ea63074020))
* **koa-generator tests:** use native FormData ([525f4d0](https://github.com/kosmojs/kosmo/commit/525f4d0e228bab9d635c65844f823a2798c65487))
* **koa-generator:** better error handler ([1babc77](https://github.com/kosmojs/kosmo/commit/1babc77c42cc36dbfe9e3b1ebc5d7f14cc7e23df))
* **koa-generator:** better responce validation ([5d178fb](https://github.com/kosmojs/kosmo/commit/5d178fbbf20f6f6d81a3e0d5b02553ef7e75d578))
* **koa-generator:** server factory typing ([c3dbe44](https://github.com/kosmojs/kosmo/commit/c3dbe44516f5d739c9f75ab471714703fba21d10))
* **lib/createPath:** add entry resolver ([be6598e](https://github.com/kosmojs/kosmo/commit/be6598e624b3368e209c97f9b82bcb1f0d337020))
* **lib/tsconfig:** include **/*.d.ts files ([158b955](https://github.com/kosmojs/kosmo/commit/158b95541ea75f1fdff6025a3130574a23fa623b))
* **mdx-generator:** consolidate config ([4ca3092](https://github.com/kosmojs/kosmo/commit/4ca30927c4f73b65f55406f89af3e2cd779f4829))
* move response body validation types to generators ([c3953b4](https://github.com/kosmojs/kosmo/commit/c3953b4a990432c9710a37ee9e553de947858901))
* **pathResolver:** drop fetch prop ([7d9e734](https://github.com/kosmojs/kosmo/commit/7d9e734c504da88cca8ab57434dd48b35a809192))
* pathTokensFactory ([e672d14](https://github.com/kosmojs/kosmo/commit/e672d14d53ac3ccb6e8ede414a874bd6f06833da))
* **react-generator:** drop meta ([791b358](https://github.com/kosmojs/kosmo/commit/791b3589b4af74103bf96fc8edb370afaba7745f))
* rename SSROptions.SSROptions.url to path ([4ece2e3](https://github.com/kosmojs/kosmo/commit/4ece2e366a4e76ae3f2d414f984e11a7c1d05fac))
* RouteSource params to Array<string> ([f86f5f9](https://github.com/kosmojs/kosmo/commit/f86f5f95e8ce664510488c07bfae8653597ffa67))
* simplify AppFactory ([6733da0](https://github.com/kosmojs/kosmo/commit/6733da05b415a690505acdc3b9e7a009db635920))
* **solid-generator:** drop meta ([419b7e9](https://github.com/kosmojs/kosmo/commit/419b7e92d93d2dbdc9259cb8443c6f20fbfb07e5))
* **solid-generator:** use renderToStringAsync ([d7e70ca](https://github.com/kosmojs/kosmo/commit/d7e70caeb31b45cabecd5e3ca6dda63aa8f1931a))
* **ssr-generator:** drop resolve.tsconfigPaths ([b02833e](https://github.com/kosmojs/kosmo/commit/b02833eb666a2f5a1b6311ec4fae0ba106165ffc))
* **ssr-generator:** sortRoutes ([bf5bcb0](https://github.com/kosmojs/kosmo/commit/bf5bcb08dc8d170e37b495f880496d4d1e1ad353))
* **ssr:** ditch serveStaticAssets option ([2cf9d7b](https://github.com/kosmojs/kosmo/commit/2cf9d7b5d785afd4f635d3ebed24ec7267dbab03))

  Static files served by the SSR server out of the box
* **ssr:** provide URL instance to render factory ([736e2d9](https://github.com/kosmojs/kosmo/commit/736e2d9fac86609bb208bf3ccad6987eb373d56d))
* **tsconfig:** add deno/bun types ([a49e56d](https://github.com/kosmojs/kosmo/commit/a49e56d199717499771407d949d8868fbd889fba))
* **tsconfig:** do not exclude lib ([3a0f16d](https://github.com/kosmojs/kosmo/commit/3a0f16d034dba7f16f5e9c119a4183b749619ced))
* **tsconfig:** jsx preserve ([d59b1ad](https://github.com/kosmojs/kosmo/commit/d59b1adee5683afc9d4cb9536e7b6ed55d41ffe7))
* **typebox-generator:** add more custom types ([32f792f](https://github.com/kosmojs/kosmo/commit/32f792fe7d7539260962d35b66988de3ec6ab2f5))
* **typebox-generator:** update TFile to accept a formidable flavored file ([8ee83bd](https://github.com/kosmojs/kosmo/commit/8ee83bd7a0db6bbcf70f58f0360ddb4865d18755))
* update generators to provide plugins without initialization ([19950aa](https://github.com/kosmojs/kosmo/commit/19950aa7af2d710daced0194ad1ce70febd7893d))
* **validation schemas:** allow direct access to schema methods ([ca2ad60](https://github.com/kosmojs/kosmo/commit/ca2ad60e99425c8ca0816ff4b93941ae4e4d913b))
* **vue-generator:** drop meta ([4352258](https://github.com/kosmojs/kosmo/commit/43522588d2fc456cac26120d9471a01df5394a01))
* which dependencies are bundled into the SSR output ([734e55a](https://github.com/kosmojs/kosmo/commit/734e55a3f4ed752e1d9e70fb9d54b596b979c20d))
