import { basename, dirname, resolve } from "node:path";
import { parseArgs, styleText } from "node:util";

import * as prompts from "@clack/prompts";
import type { Jiti } from "jiti";
import { detect, resolveCommand } from "package-manager-detector";
import semver from "semver";
import { glob } from "tinyglobby";

import {
  BACKENDS,
  type ChassisCommand,
  defaults,
  type EngineSignature,
  type FolderConfig,
  FRONTENDS,
  type KosmoSettings,
  type ProjectSettings,
  type SourceFolder,
} from "@kosmojs/core";
import {
  coreEngine,
  fetchEngine,
  h3Engine,
  honoEngine,
  koaEngine,
  mdxEngine,
  reactEngine,
  solidEngine,
  ssgEngine,
  ssrEngine,
  svelteEngine,
  typeboxEngine,
  vitestEngine,
  vueEngine,
} from "@kosmojs/dev";
import {
  configFilePattern,
  containsPathTraversalPatterns,
  pathExists,
  resolveHostAddress,
} from "@kosmojs/lib";

export const COMMANDS = [
  "folder",
  "serve",
  "build",
  "preview",
  "typecheck",
] as const;

export type Command = (typeof COMMANDS)[number];
export type CliArgs = ReturnType<typeof parseCLIArgs>;

export const parseCLIArgs = (argv: Array<string> = process.argv) => {
  const args = argv.slice(2);

  const { values, positionals } = parseArgs({
    args,
    options: {
      ...FOLDER_OPTIONS,
      overwrite: { type: "boolean" },
      mode: { type: "string", short: "m" },
      help: { type: "boolean", short: "h" },
    },
    strict: true,
    allowPositionals: true,
  });

  const [command, ...rest] = positionals as [
    command: Command,
    ...rest: Array<string>,
  ];

  // `.` stands for the project root, only meaningful to typecheck
  const folderNames = rest.filter((e) => e !== ".");

  return { values, command, rest, folderNames, original: args };
};

export const assertCommand = (command: string) => {
  exitOnError(() => {
    return !COMMANDS.includes(command as Command)
      ? `Unknown command; use one of ${styleText("blue", COMMANDS.join(", "))}`
      : undefined;
  });
};

// build and preview both default to production; test is not run from the cli
export const resolveMode = (command: ChassisCommand, mode?: string) => {
  return mode || (command === "serve" ? "development" : "production");
};

export const loadPackageJson = async (root: string) => {
  const packageFile = resolve(root, "package.json");

  const packageJson = (await pathExists(packageFile))
    ? await import(packageFile, { with: { type: "json" } })
        .then((e) => e.default)
        .catch(() => undefined)
    : undefined;

  exitOnError(() => {
    return packageJson?.kosmo
      ? undefined
      : `package.json does not exist, or it is missing the "kosmo" key`;
  });

  return packageJson as PackageJSON;
};

// biome-ignore lint: any
export const reportError = (error: any) => {
  console.error(
    error.code === "ERR_PARSE_ARGS_UNKNOWN_OPTION" //
      ? error.message
      : error,
  );
  process.exit(1);
};
export const scanConfigFiles = async (
  root: string,
  folderNames: Array<string>,
) => {
  const configFiles = await glob(
    folderNames.length
      ? folderNames.map(configFilePattern)
      : configFilePattern("*"),
    { cwd: root, absolute: true, deep: 2 },
  );

  exitOnError(() => {
    if (folderNames.length) {
      return folderNames.length !== configFiles.length
        ? "Some of the given names do not contain a valid KosmoJS source folder"
        : undefined;
    }
    return !configFiles.length //
      ? "No source folders detected"
      : undefined;
  });

  return configFiles;
};

export const loadConfigFile = async (file: string, jiti: Jiti) => {
  const name = basename(dirname(file));

  const { config, engines, error } = await jiti
    .import<Pick<SourceFolder, "config" | "engines">>(file, {
      default: true,
    })
    .then(
      ({ config, engines }) => {
        return { config, engines, error: undefined };
      },
      (error) => {
        return { config: undefined, engines: undefined, error };
      },
    );

  if (!config || error) {
    console.error(styleText(["red"], `Failed loading ${file}`));
    throw new Error(error || "No config defined");
  }

  return { name, config, engines };
};

export const projectSettingsFactory = (
  root: string,
  kosmo: KosmoSettings | undefined,
  mode: string,
): ProjectSettings => {
  return {
    root,
    mode,
    sourceFolders: [],
    devHost: resolveHostAddress(kosmo, "devHost"),
    previewHost: resolveHostAddress(kosmo, "previewHost"),
    distDir: kosmo?.distDir || defaults.distDir,
  };
};

export const readAnswer = async <T>(input: Promise<T | symbol>) => {
  const value = await input;
  if (prompts.isCancel(value)) {
    prompts.cancel("Cancelled");
    process.exit(0);
  }

  return value;
};

export const printAnswer = (message: string, value: string) => {
  prompts.log.step(`${message}\n${styleText("dim", value)}`);
};

export const printMessage = (
  message: string,
  ttyLogger: "intro" | "note" | "outro",
) => {
  // biome-ignore lint: performance/noDynamicNamespaceImportAccess
  isTTY() ? prompts[ttyLogger](message) : console.log(message);
};

export { prompts };

export type PackageJSON = {
  kosmo?: KosmoSettings;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
};

export type FolderOptions = {
  name: string;
  frontend?: keyof typeof FRONTENDS | undefined;
  backend?: keyof typeof BACKENDS | undefined;
  sidecar?: boolean | undefined;
};

export const FOLDER_OPTIONS = {
  name: { type: "string" },
  frontend: { type: "string" },
  backend: { type: "string" },
  sidecar: { type: "boolean" },
} as const;

type DependencyEntry = ["dependencies" | "devDependencies", string, string];

export const compareDependencies = (
  oldPackageJson: PackageJSON,
  newPackageJson: PackageJSON,
): Array<DependencyEntry> => {
  const newDependencies: Array<DependencyEntry> = [];

  for (const key of ["dependencies", "devDependencies"] as const) {
    for (const [pkg, ver] of Object.entries(newPackageJson[key] || {}) as Array<
      [string, string]
    >) {
      if (!oldPackageJson[key]?.[pkg]) {
        newDependencies.push([key, pkg, ver]);
      }
    }
  }

  return newDependencies;
};

export const isTTY = () => {
  return process.env.CI || !process.stdout.isTTY ? false : true;
};

export const assertFolderName = async (
  name: string | undefined,
): Promise<string> => {
  if (!name) {
    if (isTTY()) {
      const name = await readAnswer<string>(
        prompts.text({ message: "Folder Name", validate: validateName }),
      );
      return name as string;
    } else {
      exitOnError(() => "No folder name provided");
      // decorative line, never throws
      throw new Error("No folder name provided");
    }
  } else {
    exitOnError(() => validateName(name, "No folder name provided"));
    return name;
  }
};

export const validateName = (
  name: string | undefined,
  emptyNameError: string = "No name provided",
) => {
  if (!name?.trim()) {
    return emptyNameError;
  }
  if (/[^\w.@$+-]/.test(name)) {
    return "May contain only alphanumerics or any of . - + $ @";
  }
  if (containsPathTraversalPatterns(name)) {
    return "Should not contain path traversal patterns";
  }
  if (name.startsWith("-")) {
    return "Should not start with a dash";
  }
  return undefined;
};

export const exitOnError = (validator: () => string | undefined) => {
  const error = validator();
  if (error) {
    console.error(styleText(["red"], `✗ ${error}`));
    process.exit(1);
  }
};

export const resolveFolderEngines = (
  options: FolderOptions,
  config: FolderConfig,
) => {
  const { frontend, backend } = options;

  const engines: Array<EngineSignature> = [
    // always present and always first
    coreEngine(),
  ];

  if (frontend === "solid") {
    engines.push(solidEngine());
  } else if (frontend === "react") {
    engines.push(reactEngine());
  } else if (frontend === "vue") {
    engines.push(vueEngine());
  } else if (frontend === "svelte") {
    engines.push(svelteEngine());
  } else if (frontend === "mdx") {
    engines.push(mdxEngine());
  } else if (frontend !== undefined) {
    throw new Error(`Unknown frontend: ${frontend}`);
  }

  if (backend === "hono") {
    engines.push(honoEngine());
  } else if (backend === "h3") {
    engines.push(h3Engine());
  } else if (backend === "koa") {
    engines.push(koaEngine());
  } else if (backend !== undefined) {
    throw new Error(`Unknown backend: ${backend}`);
  }

  if (frontend) {
    if (config?.frontend?.ssr !== false) {
      engines.push(ssrEngine());
    }

    if (config?.frontend?.ssg !== false && config?.frontend?.ssr !== false) {
      engines.push(ssgEngine());
    }
  }

  if (backend) {
    if (config?.fetch !== false) {
      engines.push(fetchEngine());
    }
  }

  if ((backend || frontend) && config?.validation !== false) {
    engines.push(typeboxEngine());
  }

  if (config?.frontend?.test || config?.backend?.test) {
    engines.push(vitestEngine());
    if (!engines.some((e) => e.meta.slot === "fetch")) {
      // backend testing implies fetch clients
      engines.push(fetchEngine());
    }
  }

  return engines;
};

export const packageManager = async () => {
  const pm = await detect();
  return {
    name: pm?.name,
    command(command: "install" | "run", ...args: Array<string>) {
      const a = args.length ? ` ${args.join(" ")}` : "";
      const resolved = pm ? resolveCommand(pm.agent, command, args) : undefined;
      return resolved
        ? `${resolved.command} ${resolved.args.join(" ")}`.trim()
        : {
            install: [
              `npm install${a}`,
              `${styleText(["dim"], `# pnpm install${a} / yarn install${a}`)}`,
            ].join(" "),
            run: [
              `npm run${a}`,
              `${styleText(["dim"], `# pnpm dev${a} / yarn dev${a}`)}`,
            ].join(" "),
          }[command];
    },
  };
};

export const checkDependencies = async (
  packageJson: PackageJSON,
  engines: Array<EngineSignature>,
) => {
  const { dependencies = {}, devDependencies = {} } = packageJson;

  const missing: Array<[string, string, string]> = [];
  const outdated: Array<[string, string, string]> = [];

  const required = engines.flatMap((engine) => {
    return (["dependencies", "devDependencies"] as const).flatMap((key) => {
      return engine[key]
        ? Object.entries(
            typeof engine[key] === "function"
              ? (engine[key] as Function)(engine.options)
              : (engine[key] as object),
          ).flatMap(([name, v]) => {
            const minVersion = semver.minVersion(v as string)?.version;
            return minVersion ? [[name, minVersion, key]] : [];
          })
        : [];
    });
  });

  for (const [name, minVersion, key] of required) {
    const rawVersion = dependencies[name] || devDependencies[name];

    if (/^\w+:/.test(rawVersion)) {
      // ignore link:, file: etc.
      continue;
    }

    const version = rawVersion
      ? semver.minVersion(rawVersion)?.version
      : undefined;

    if (!rawVersion || !version) {
      missing.push([name, minVersion, key]);
    } else {
      if (semver.lt(version, minVersion)) {
        outdated.push([name, minVersion, key]);
      }
    }
  }

  if (missing.length) {
    console.error(
      styleText(
        ["red", "italic"],
        `There are ${missing.length} missing dependencies, please consider installing them.`,
      ),
    );
    for (const key of ["dependencies", "devDependencies"]) {
      const deps = missing.filter((e) => e[2] === key);
      if (deps.length) {
        console.error(
          `${key}: ${styleText(["blue"], deps.map(([name]) => name).join(" "))}`,
        );
      }
    }
  }

  if (outdated.length) {
    console.error(
      styleText(
        ["yellow", "italic"],
        `There are ${outdated.length} outdated dependencies, please consider updating them:`,
      ),
    );
    console.error(outdated.map(([name]) => name).join(" "));
    console.error();
  }
};

export const printUsage = () => {
  const usage = [
    "",
    `🚀 ${styleText(["bold", "underline", "cyan"], "KosmoJS CLI")}`,
    "",

    styleText("bold", "FOLDER COMMAND"),
    "",
    `  ${styleText("blue", "kosmo folder")}`,
    `  Create a Source Folder in interactive mode, prompting for each step`,
    "",
    styleText(
      "bold",
      "  Provide flags up front to create a Source Folder without prompts:",
    ),
    `  ${styleText("cyan", `--name`)} ${styleText("yellow", "folder name")} ${styleText("dim", "(required)")}`,
    `  ${styleText("cyan", `--frontend`)} ${styleText("yellow", Object.keys(FRONTENDS).join("|"))}`,
    `  ${styleText("cyan", `--backend`)} ${styleText("yellow", Object.keys(BACKENDS).join("|"))}`,
    `  ${styleText("cyan", "--sidecar")} ${styleText("yellow", "add a sidecar")}`,
    `  ${styleText("cyan", "--overwrite")} ${styleText("yellow", "overwrite existing files")} ${styleText("dim", "(use with caution)")}`,
    "",
    `  ${styleText(["magenta"], "at least one of --frontend / --backend / --sidecar required")}`,
    "",

    styleText("bold", "SERVE COMMAND"),
    "",
    `  ${styleText("blue", "kosmo serve")}`,
    `  Start dev server for all source folders`,
    "",
    `  ${styleText("blue", "kosmo serve")} ${styleText("magenta", "admin")}`,
    `  Start dev server for single source folder`,
    "",
    `  ${styleText("blue", "kosmo serve")} ${styleText("magenta", "admin front")}`,
    `  Start dev server for multiple source folders`,
    "",
    `  ${styleText("blue", "kosmo serve")} ${styleText("green", "--mode stage")}`,
    `  Start dev server using a custom mode (development by default on serve)`,
    "",

    styleText("bold", "PREVIEW COMMAND"),
    "",
    `  ${styleText("blue", "kosmo preview")}`,
    `  Build all source folders and serve the build output, rebuilding on change`,
    "",
    `  ${styleText("blue", "kosmo preview")} ${styleText("magenta", "admin front")}`,
    `  Preview selected source folders only`,
    "",
    `  ${styleText("blue", "kosmo preview")} ${styleText("green", "--mode stage")}`,
    `  Preview using a custom mode (production by default on preview)`,
    "",

    styleText("bold", "BUILD COMMAND"),
    "",
    `  ${styleText("blue", "kosmo build")}`,
    `  Build all source folders`,
    "",
    `  ${styleText("blue", "kosmo build")} ${styleText("magenta", "admin")}`,
    `  Build single source folder`,
    "",
    `  ${styleText("blue", "kosmo build")} ${styleText("magenta", "admin front")}`,
    `  Build multiple source folders`,
    "",
    `  ${styleText("blue", "kosmo build")} ${styleText("green", "--mode stage")}`,
    `  Build using a custom mode (production by default on build)`,
    "",

    styleText("bold", "TYPECHECK COMMAND"),
    "",
    `  ${styleText("blue", "kosmo typecheck")}`,
    `  Typecheck all source folders`,
    "",
    `  ${styleText("blue", "kosmo typecheck")} ${styleText("magenta", "admin")}`,
    `  Typecheck single source folder`,
    "",
    `  ${styleText("blue", "kosmo typecheck")} ${styleText("magenta", "admin front")}`,
    `  Typecheck multiple source folders`,
    "",
    `  ${styleText("blue", "kosmo typecheck")} ${styleText("magenta", ".")}`,
    `  Typecheck the project root only`,
    "",
    `  ${styleText("blue", "kosmo typecheck")} ${styleText("magenta", ". admin")}`,
    `  Typecheck the project root along with given folders`,
    "",

    styleText("bold", "COMMON OPTIONS"),
    "",
    `  ${styleText("cyan", "-h, --help")}`,
    `  Display this help message and exit`,
    "",
  ];

  for (const line of usage) {
    console.log(line);
  }
};
