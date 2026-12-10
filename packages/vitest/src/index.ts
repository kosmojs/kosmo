import { basename, dirname, join, posix } from "node:path";
import { format, parseArgs } from "node:util";

import { createJiti } from "jiti";
import { glob } from "tinyglobby";
import type {
  TestProjectConfiguration,
  UserWorkspaceConfig,
} from "vitest/config";

import {
  DEFAULT_TEST_PATTERN,
  defaults,
  type ProjectSettings,
  type SourceFolder,
} from "@kosmojs/core";
import {
  configFilePattern,
  loadEnvFiles,
  mergeConfigs,
  pathResolver,
  vitePluginsFactory,
} from "@kosmojs/lib";

export {
  findFreePortRange,
  loadEnvFiles,
  resolveHostAddress,
} from "@kosmojs/lib";

export const loadConfig = async (
  root: string,
): Promise<UserWorkspaceConfig> => {
  const jiti = createJiti(root);

  const configFiles = await glob(configFilePattern("*"), {
    cwd: root,
    absolute: true,
    deep: 2,
  });

  const projects: Array<TestProjectConfiguration> = [];
  const command = "test";

  const { values } = parseArgs({
    options: {
      mode: { type: "string", short: "m" },
    },
    strict: false,
    allowPositionals: true,
  });

  const mode = typeof values.mode === "string" ? values.mode : "test";

  for (const file of configFiles) {
    const { config, engines } = await jiti.import<
      Pick<SourceFolder, "config" | "engines">
    >(file, { default: true });

    const name = basename(dirname(file));

    const envSources = await loadEnvFiles({ root, name, mode, config });

    const sourceFolder: SourceFolder = {
      name,
      config,
      engines,
      envSources,
    };

    const projectSettings: ProjectSettings = {
      mode,
      root,
      sourceFolders: [sourceFolder],
      devHost: "/dev/null",
      previewHost: "/dev/null",
      distDir: "/dev/null",
    };

    const { createPath } = pathResolver(projectSettings, sourceFolder);

    const testEngine = engines.find(({ meta }) => meta.slot === "test");
    const testFactory = testEngine?.factory(projectSettings, sourceFolder);

    // Only the test engine seeds here:
    // it (re)writes the harness and never touches core route output.
    // Every other engine comes from the last seed.
    await testFactory?.seed();

    // Env files are the only source of test configuration.
    // The frontend's serverEnv carries keys that must not reach `import.meta.env`.
    const envFor = (scope: SourceFolder["envSources"][number]["scope"]) => {
      return Object.assign(
        {},
        ...sourceFolder.envSources.flatMap((source) => {
          if (source.scope !== scope) {
            return [];
          }
          return source.scope === "frontend"
            ? [source.serverEnv || source.env]
            : [source.env];
        }),
      );
    };

    const includePattern = (scope: "backend" | "frontend") => {
      const cfg = config[scope];

      const dir = defaults[scope === "backend" ? "apiDir" : "pagesDir"];

      const defaultFile = format(DEFAULT_TEST_PATTERN, "index");

      const [path = dir, file = defaultFile] =
        typeof cfg?.test === "object" && typeof cfg?.test.seed === "object"
          ? [
              cfg.test.seed.path
                ? posix.join(cfg.test.seed.path, dir)
                : undefined,
              cfg.test.seed.name,
            ]
          : [dir, defaultFile];

      return posix.join(defaults.srcDir, sourceFolder.name, path, "**", file);
    };

    const vitePlugins = vitePluginsFactory(projectSettings, sourceFolder);

    const plugins = [
      vitePlugins.nodePrefix(),
      vitePlugins.tsconfigPaths(),
      vitePlugins.virtualModules({ kind: "ssr", command }),
    ];

    if (config.backend?.test) {
      projects.push(
        mergeConfigs(
          // user-provided backend config - lowest priority
          config.backend?.viteConfig,

          // user-provided test config
          typeof config.backend?.test === "object"
            ? config.backend.test.viteConfig
            : undefined,

          // engine config - higher priority
          testFactory?.viteConfig?.({ kind: "backend", command }),

          // main config - highest priority
          {
            mode,
            plugins: [...plugins, vitePlugins.envProvider("backend")],
            resolve: {
              conditions: ["node"],
            },
            test: {
              environment: "node",
              name: `${sourceFolder.name}:api`,
              root,
              include: [includePattern("backend")],
              env: envFor("backend"),
            },
          },
        ),
      );
    }

    if (config.frontend?.test) {
      projects.push(
        mergeConfigs(
          // user-provided frontend config - lowest priority
          config.frontend?.viteConfig,

          // user-provided test config
          typeof config.frontend?.test === "object"
            ? config.frontend.test.viteConfig
            : undefined,

          // engine config - higher priority
          testFactory?.viteConfig?.({ kind: "frontend", command }),

          // main config - highest priority
          {
            mode,
            plugins: [...plugins, vitePlugins.envProvider("frontend")],
            resolve: {
              conditions: ["node"],
            },
            test: {
              environment: "node",
              name: `${sourceFolder.name}:pages`,
              root,
              include: [includePattern("frontend")],
              globalSetup: [createPath.lib("test/frontend-setup.ts")],
              env: envFor("frontend"),
            },
          },
        ),
      );
    }

    if (config.sidecar?.test) {
      projects.push(
        mergeConfigs(
          // user-provided sidecar config - lowest priority
          config.sidecar?.viteConfig,

          // user-provided test config
          typeof config.sidecar?.test === "object"
            ? config.sidecar.test.viteConfig
            : undefined,

          // engine config - higher priority
          testFactory?.viteConfig?.({ kind: "sidecar", command }),

          // main config - highest priority
          {
            mode,
            plugins: [...plugins, vitePlugins.envProvider("sidecar")],
            resolve: {
              conditions: ["node"],
            },
            test: {
              environment: "node",
              name: `${sourceFolder.name}:sidecar`,
              root,
              include: [
                posix.join(
                  defaults.srcDir,
                  sourceFolder.name,
                  defaults.sidecarDir,
                  "**",
                  format(DEFAULT_TEST_PATTERN, "*"),
                ),
              ],
              env: envFor("sidecar"),
            },
          },
        ),
      );
    }
  }

  return {
    resolve: {
      alias: {
        [defaults.appPrefix]: root,
        [defaults.appSrcPrefix]: join(root, defaults.srcDir),
        [defaults.appLibPrefix]: join(root, defaults.varDir, defaults.libDir),
      },
    },
    test: { projects },
  };
};
