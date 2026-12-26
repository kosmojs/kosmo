import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";

import { createProject } from "create-kosmo";
import { createJiti } from "jiti";
import {
  BACKENDS,
  DEFAULT_HOST,
  DEFAULT_PORT,
  DEFAULT_PREVIEW_HOST,
  DEFAULT_PREVIEW_PORT,
  defaults,
  FRONTENDS,
  type ProjectSettings,
  type SourceFolder,
} from "kosmojs";
import { glob } from "tinyglobby";
import { afterAll, beforeAll, describe, expect, test } from "vitest";

import { createSourceFolder } from "@kosmojs/cli";
import chassis from "@kosmojs/dev/chassis";
import { loadEnvFiles, pathResolver } from "@kosmojs/lib";

import { dependencies } from "../../package.json" with { type: "json" };
import { installDependencies, pkgsDir } from "..";

type Frontend = keyof typeof FRONTENDS;
type Backend = keyof typeof BACKENDS;

type SeededFilePattern = {
  path: RegExp;
  match: Array<RegExp>;
  reject?: Array<RegExp>;
};

type FrontendSeedOptions = {
  stack: Frontend;
  ext: string;
  linkExt?: string;
  app: Array<RegExp>;
  link: Array<RegExp>;
  welcome: Array<RegExp>;
  page: Array<RegExp>;
  layout: Array<RegExp>;
  rootError: Array<RegExp>;
  routeError: Array<RegExp>;
  extra?: Array<SeededFilePattern>;
};

const frontendSeed = ({
  stack,
  ext,
  linkExt = ext,
  app,
  link,
  welcome,
  page,
  layout,
  rootError,
  routeError,
  extra = [],
}: FrontendSeedOptions): Array<SeededFilePattern> => {
  return [
    {
      path: /^kosmo\.config\.ts$/,
      match: [/defineConfig/, new RegExp(`stack: "${stack}"`)],
    },
    {
      path: /^tsconfig\.json$/,
      match: [/var\/lib\/[^/]+\/tsconfig\.json/],
    },
    { path: /^public\/favicon\.svg$/, match: [/<svg/] },
    { path: /^index\.html$/, match: [/id="app"/, /client\.ts/] },
    { path: new RegExp(`^app\\.${ext}$`), match: app },
    { path: new RegExp(`^components\\/Link\\.${linkExt}$`), match: link },
    {
      path: /^router\.ts$/,
      match: [/routerFactory/, /createRouters/, /from "\.\/app/],
    },
    {
      path: /^entry\/client\.ts$/,
      match: [/createRoutes\(\)/, /clientRouter/],
    },
    {
      path: /^entry\/server\.ts$/,
      match: [/createRoutes\(\)/, /serverRouter/],
    },
    { path: new RegExp(`^pages\\/error\\.${ext}$`), match: rootError },
    {
      path: /^pages\/index\/index\.ts$/,
      match: [/from "_\/pages"/, /defineRoute<"index">\(\)/],
    },
    { path: new RegExp(`^pages\\/index\\/page\\.${ext}$`), match: welcome },
    {
      path: /^pages\/demo\/index\.ts$/,
      match: [/from "_\/pages"/, /defineRoute<"demo">\(\)/],
    },
    { path: new RegExp(`^pages\\/demo\\/page\\.${ext}$`), match: page },
    { path: new RegExp(`^pages\\/demo\\/layout\\.${ext}$`), match: layout },
    {
      path: new RegExp(`^pages\\/demo\\/error\\.${ext}$`),
      match: routeError,
      reject: [/404 - Not Found/, /status === 404/],
    },
    ...extra,
  ];
};

const frontendSeeds: Record<Frontend, Array<SeededFilePattern>> = {
  react: frontendSeed({
    stack: "react",
    ext: "tsx",
    app: [/AppProvider/, /Outlet/],
    link: [/import LinkComponent/, /LinkProps/, /_\/components\/Link/],
    welcome: [/export \{ default \} from "_\/samples\/welcome\.tsx"/],
    page: [
      /import PageSample from "_\/samples\/page\.tsx"/,
      /routeName: "demo"/,
    ],
    layout: [
      /import \{ Outlet \} from "react-router"/,
      /export default function Layout/,
    ],
    rootError: [
      /errorPageFactory/,
      /props\.error\.status === 404/,
      /404 - Not Found/,
      /Something went wrong/,
    ],
    routeError: [
      /errorPageFactory/,
      /props\.error\.message/,
      /Something went wrong/,
    ],
  }),
  solid: frontendSeed({
    stack: "solid",
    ext: "tsx",
    app: [/AppProvider/, /ParentComponent/],
    link: [/import LinkComponent/, /LinkProps/, /_\/components\/Link/],
    welcome: [/export \{ default \} from "_\/samples\/welcome\.tsx"/],
    page: [
      /import PageSample from "_\/samples\/page\.tsx"/,
      /routeName: "demo"/,
    ],
    layout: [/ParentComponent/, /props\.children/],
    rootError: [
      /errorPageFactory/,
      /props\.error\.status === 404/,
      /404 - Not Found/,
      /Something went wrong/,
    ],
    routeError: [
      /errorPageFactory/,
      /props\.error\.message/,
      /Something went wrong/,
    ],
  }),
  vue: frontendSeed({
    stack: "vue",
    ext: "vue",
    app: [/AppProvider/, /RouterView/],
    link: [/import LinkComponent/, /LinkProps/, /_\/components\/Link/],
    welcome: [/import WelcomePage from "_\/samples\/welcome\.vue"/],
    page: [
      /import PageSample from "_\/samples\/page\.vue"/,
      /routeName="demo"/,
    ],
    layout: [/<router-view \/>/],
    rootError: [
      /defineProps<PageErrorProps>/,
      /props\.error\.status === 404/,
      /404 - Not Found/,
      /Something went wrong/,
    ],
    routeError: [
      /defineProps<PageErrorProps>/,
      /props\.error\.message/,
      /Something went wrong/,
    ],
  }),
  svelte: frontendSeed({
    stack: "svelte",
    ext: "svelte",
    app: [/AppProvider/, /\{@render children\(\)\}/],
    link: [/import LinkComponent/, /LinkProps/, /_\/components\/Link/],
    welcome: [/import WelcomePage from "_\/samples\/welcome\.svelte"/],
    page: [
      /import PageSample from "_\/samples\/page\.svelte"/,
      /routeName=\{"demo"\}/,
    ],
    layout: [/\{@render children\(\)\}/, /\$props/],
    rootError: [
      /PageErrorProps/,
      /error\.status === 404/,
      /404 - Not Found/,
      /Something went wrong/,
    ],
    routeError: [/PageErrorProps/, /error\.message/, /Something went wrong/],
  }),
  mdx: frontendSeed({
    stack: "mdx",
    ext: "mdx",
    linkExt: "tsx",
    app: [/AppProvider/, /\{props\.children\}/],
    link: [/import LinkComponent/, /LinkProps/, /_\/components\/Link/],
    welcome: [/import WelcomePage from "_\/samples\/welcome\.tsx"/],
    page: [
      /import PageSample from "_\/samples\/page\.tsx"/,
      /routeName="demo"/,
    ],
    layout: [/\{props\.children\}/],
    rootError: [
      /PageError\(props\)/,
      /error\.status === 404/,
      /404 - Not Found/,
      /Something went wrong/,
    ],
    routeError: [
      /PageError\(props\)/,
      /error\.message/,
      /Something went wrong/,
    ],
    extra: [
      {
        path: /^components\/mdx\.ts$/,
        match: [/export const components/, /MDXProvidedComponents/],
      },
    ],
  }),
};

type BackendSeedOptions = {
  stack: Backend;
  app: Array<RegExp>;
  dev: Array<RegExp>;
  errors: Array<RegExp>;
  env: Array<RegExp>;
  route: (name: string) => Array<RegExp>;
};

const backendSeed = ({
  stack,
  app,
  dev,
  errors,
  env,
  route,
}: BackendSeedOptions): Array<SeededFilePattern> => {
  return [
    {
      path: /^kosmo\.config\.ts$/,
      match: [/defineConfig/, new RegExp(`stack: "${stack}"`)],
    },
    {
      path: /^tsconfig\.json$/,
      match: [/var\/lib\/[^/]+\/tsconfig\.json/],
    },
    { path: /^api\/app\.ts$/, match: app },
    { path: /^api\/dev\.ts$/, match: dev },
    { path: /^api\/errors\.ts$/, match: errors },
    { path: /^api\/env\.d\.ts$/, match: env },
    {
      path: /^api\/server\.ts$/,
      match: [
        /import \{ serve \} from "_\/api\/factory"/,
        /from "\.\/app"/,
        /await serve\(app\)/,
      ],
    },
    {
      path: /^api\/use\.ts$/,
      match: [
        /import \{ use \} from "_\/api"/,
        /export default \[/,
        /use\(async function useExample/,
      ],
    },
    { path: /^api\/index\/index\.ts$/, match: route("index") },
    { path: /^api\/demo\/index\.ts$/, match: route("demo") },
    {
      path: /^api\/demo\/use\.ts$/,
      match: [
        /import \{ use \} from "_\/api"/,
        /export type UseT = \{\};/,
        /use<UseT>/,
      ],
    },
  ];
};

const backendRoute = (backend: Backend, name: string): Array<RegExp> => {
  const reply = {
    h3: new RegExp(`return "${name} route starts here`),
    hono: new RegExp(`ctx\\.text\\("${name} route starts here`),
    koa: new RegExp(`ctx\\.body = "${name} route starts here`),
  }[backend];

  return [
    /import \{ defineRoute \} from "_\/api"/,
    new RegExp(`defineRoute<"${name}">`),
    reply,
  ];
};

const backendSeeds: Record<Backend, Array<SeededFilePattern>> = {
  h3: backendSeed({
    stack: "h3",
    app: [/from "h3"/, /onError\(defaultErrorHandler\)/, /appFactory/],
    dev: [/from "h3\/node"/, /toNodeHandler\(app\)/, /devSetup/],
    errors: [
      /errorHandlerFactory/,
      /error instanceof HTTPError/,
      /ctx\.req\.headers\.get\("accept"\)/,
    ],
    env: [/export declare module "_\/api"/, /interface DefaultContext/],
    route: (name) => backendRoute("h3", name),
  }),
  hono: backendSeed({
    stack: "hono",
    app: [/appFactory/, /app\.onError\(defaultErrorHandler\)/],
    dev: [
      /from "@hono\/node-server"/,
      /getRequestListener\(app\.fetch\)/,
      /devSetup/,
    ],
    errors: [
      /from "hono\/accepts"/,
      /error instanceof HTTPException/,
      /errorHandlerFactory/,
    ],
    env: [/export declare module "_\/api"/, /interface DefaultVariables/],
    route: (name) => backendRoute("hono", name),
  }),
  koa: backendSeed({
    stack: "koa",
    app: [/appFactory/, /app\.use\(defaultErrorHandler\)/],
    dev: [/devSetup/, /app\.callback\(\)/],
    errors: [/errorHandlerFactory/, /ctx\.accepts\("json"\)/],
    env: [/export declare module "_\/api"/, /interface DefaultState/],
    route: (name) => backendRoute("koa", name),
  }),
};

const assertSeeded = (
  stack: string,
  patterns: Array<SeededFilePattern>,
  files: Map<string, string>,
) => {
  const matched = new Set<SeededFilePattern>();

  for (const [file, content] of files) {
    const applicable = patterns.filter((entry) => entry.path.test(file));

    expect(
      applicable.length,
      `${stack}: no seed pattern for ${file}`,
    ).toBeGreaterThan(0);

    for (const entry of applicable) {
      matched.add(entry);

      for (const pattern of entry.match) {
        expect(content, `${stack}: ${file} should match ${pattern}`).toMatch(
          pattern,
        );
      }

      for (const pattern of entry.reject ?? []) {
        expect(
          content,
          `${stack}: ${file} should not match ${pattern}`,
        ).not.toMatch(pattern);
      }
    }
  }

  for (const entry of patterns) {
    expect(
      matched.has(entry),
      `${stack}: no seeded file matched ${entry.path}`,
    ).toBe(true);
  }
};

const frontendExtensions: Record<Frontend, string> = {
  react: "tsx",
  solid: "tsx",
  vue: "vue",
  svelte: "svelte",
  mdx: "mdx",
};

const readFiles = async (dir: string) => {
  const paths = await glob("**/*", {
    cwd: dir,
    onlyFiles: true,
    dot: true,
    followSymbolicLinks: false,
  });

  // the empty entry frontend builds bundle instead of the app
  const seeded = paths.filter((path) => !path.endsWith(".seed-entry.ts"));

  const files = new Map<string, string>();

  for (const path of seeded) {
    const file = path.replaceAll("\\", "/");
    files.set(file, await readFile(resolve(dir, path), "utf8"));
  }

  return files;
};

describe("seed created files through chassis", () => {
  const frontendCases = (Object.keys(FRONTENDS) as Array<Frontend>).map(
    (frontend) => ({
      name: `frontend-${frontend}`,
      frontend,
      backend: undefined,
    }),
  );

  const backendCases = (Object.keys(BACKENDS) as Array<Backend>).map(
    (backend) => ({
      name: `backend-${backend}`,
      frontend: undefined,
      backend,
    }),
  );

  const cases = [...frontendCases, ...backendCases];

  let tempDir = "";
  let snapshots = new Map<string, Map<string, string>>();

  beforeAll(async () => {
    tempDir = await mkdtemp(resolve(tmpdir(), ".kosmojs-seed-"));
    const root = resolve(tempDir, "app");

    await createProject(root, {
      dependencies: {
        mrmime: dependencies["mrmime"],
        kosmojs: `${pkgsDir}/kosmojs`,
      },
      devDependencies: {
        "@kosmojs/dev": `${pkgsDir}/dev`,
        "@kosmojs/cli": `${pkgsDir}/cli`,
        "@kosmojs/vitest": `${pkgsDir}/vitest`,
      },
    });

    const projectSettings: ProjectSettings = {
      root,
      mode: "test",
      sourceFolders: [],
      devHost: `${DEFAULT_HOST}:${DEFAULT_PORT}`,
      previewHost: `${DEFAULT_PREVIEW_HOST}:${DEFAULT_PREVIEW_PORT}`,
      distDir: defaults.distDir,
    };

    for (const item of cases) {
      await createSourceFolder(
        root,
        {
          name: item.name,
          frontend: item.frontend,
          backend: item.backend,
        },
        item.frontend ? { frontend: { ssr: false, ssg: false } } : {},
      );

      const { createPath } = pathResolver(projectSettings, {
        name: item.name,
      } as SourceFolder);

      if (item.frontend) {
        const ext = frontendExtensions[item.frontend];

        await mkdir(createPath.pages("demo"), { recursive: true });
        await writeFile(createPath.pages("demo", "index.ts"), "", "utf8");
        await writeFile(createPath.pages("demo", `page.${ext}`), "", "utf8");
        await writeFile(createPath.pages("demo", `layout.${ext}`), "", "utf8");
        await writeFile(createPath.pages("demo", `error.${ext}`), "", "utf8");
      } else if (item.backend) {
        await mkdir(createPath.api("demo"), { recursive: true });
        await writeFile(createPath.api("demo", "index.ts"), "", "utf8");
        await writeFile(createPath.api("demo", "use.ts"), "", "utf8");
      }
    }

    await installDependencies(root);

    const jiti = createJiti(root);

    for (const item of cases) {
      const { createPath } = pathResolver(projectSettings, {
        name: item.name,
      } as SourceFolder);

      const { config, engines } = await jiti.import<
        Pick<SourceFolder, "config" | "engines">
      >(createPath.src("kosmo.config.ts"), { default: true });

      const envSources = await loadEnvFiles({
        root,
        name: item.name,
        mode: projectSettings.mode,
        config,
      });

      const sourceFolder: SourceFolder = {
        name: item.name,
        config,
        engines,
        envSources,
      };

      projectSettings.sourceFolders.push(sourceFolder);
    }

    /**
     * Seeding happens in the engines' build hooks before Vite bundles.
     * Frontends bundle one empty entry instead of the app so the matrix stays fast
     * and framework compilers (e.g. Vue's imported prop types on TypeScript 7)
     * do not get in the way of asserting the seeded source files.
     * */
    for (const sourceFolder of projectSettings.sourceFolders) {
      const frontendConfig = sourceFolder.config.frontend;

      if (frontendConfig) {
        const { createPath } = pathResolver(projectSettings, sourceFolder);
        const seedEntry = createPath.src(".seed-entry.ts");

        await writeFile(seedEntry, "export {};\n", "utf8");

        const { viteConfig } = frontendConfig;

        frontendConfig.viteConfig = {
          ...viteConfig,
          build: {
            ...viteConfig?.build,
            rolldownOptions: {
              ...viteConfig?.build?.rolldownOptions,
              input: seedEntry,
            },
          },
        };
      }
    }

    await chassis("build", projectSettings);

    snapshots = new Map();

    for (const sourceFolder of projectSettings.sourceFolders) {
      const { createPath } = pathResolver(projectSettings, sourceFolder);
      snapshots.set(sourceFolder.name, await readFiles(createPath.src()));
    }
  }, 300_000);

  afterAll(async () => {
    if (tempDir) {
      await rm(tempDir, { recursive: true, force: true, maxRetries: 10 });
    }
  });

  for (const frontend of Object.keys(FRONTENDS) as Array<Frontend>) {
    test(`${frontend}: seeds every frontend file`, () => {
      assertSeeded(
        `frontend-${frontend}`,
        frontendSeeds[frontend],
        snapshots.get(`frontend-${frontend}`) ?? new Map(),
      );
    });
  }

  for (const backend of Object.keys(BACKENDS) as Array<Backend>) {
    test(`${backend}: seeds every backend file`, () => {
      assertSeeded(
        `backend-${backend}`,
        backendSeeds[backend],
        snapshots.get(`backend-${backend}`) ?? new Map(),
      );
    });
  }
});
