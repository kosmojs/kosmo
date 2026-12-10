import { readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { parseEnv, styleText } from "node:util";

import { glob } from "tinyglobby";

import {
  DEFAULT_ENV_PREFIX,
  defaults,
  type EnvSource,
  type SourceFolder,
} from "@kosmojs/core";

import { expandEnv } from "./dotenv-expand";

const SCOPES = ["frontend", "backend", "sidecar"] as const;

/**
 * Keys an env provider has written into `process.env`.
 * A later load still reads those keys from files,
 * so one side's provider cannot hide another side's scoped file from the loader.
 * */
const globals = globalThis as typeof globalThis & {
  __kosmoAppliedEnvKeys?: Set<string>;
};

globals.__kosmoAppliedEnvKeys ??= new Set<string>();

const appliedKeys = globals.__kosmoAppliedEnvKeys;

export const markEnvApplied = (keys: Iterable<string>) => {
  for (const key of keys) {
    appliedKeys.add(key);
  }
};

const plainEnvFilesFor = (mode: string) => {
  return [".env", ".env.local", `.env.${mode}`, `.env.${mode}.local`];
};

const scopeEnvFilesFor = (scope: EnvSource["scope"]) => {
  return [`.env:${scope}`, `.env:${scope}.local`];
};

const modeScopeEnvFilesFor = (mode: string, scope: EnvSource["scope"]) => {
  return [`.env.${mode}:${scope}`, `.env.${mode}:${scope}.local`];
};

/**
 * Every env file the loader can read for a mode, across all scopes.
 * Used by the supervisor to watch them for changes.
 * */
export const envFilesFor = (mode: string) => {
  return [
    ...plainEnvFilesFor(mode),
    ...SCOPES.flatMap((scope) => scopeEnvFilesFor(scope)),
    ...SCOPES.flatMap((scope) => modeScopeEnvFilesFor(mode, scope)),
  ];
};

/**
 * Read the env files of a source folder, per scope.
 *
 * Lookup dirs: the project root then the source folder, or the scope's `envDir`
 * (relative to the source folder) when set; `envDir: false` skips the scope.
 *
 * As in Vite, all files of a scope are merged first, later files winning,
 * then expanded once, so a reference may point at a key from another file.
 * Keys already set in `process.env` are left out - the real environment wins.
 * Keys written by an env provider are the exception: they stay readable,
 * so a scoped file always applies to its side.
 *
 * - frontend: `env` keeps only keys matching `envPrefix` (`VITE_` by default),
 * since these get inlined into the bundle; `serverEnv` keeps every key for the SSR server
 * and the in-process test API, which must not reach the client.
 * - backend: every key is kept, unless a prefix given.
 * - sidecar: same as backend.
 *
 * Files scoped to one side (`:<scope>` and `<mode>:<scope>`) load only for that scope.
 * Within a directory, scoped files outrank the plain ones,
 * and mode-scoped files outrank the scope-wide ones.
 * The source folder's files outrank the project root's, whatever their kind.
 *
 * Nothing is written to `process.env`.
 * */
export const loadEnvFiles = async ({
  root,
  name,
  mode,
  config,
}: {
  root: string;
  name: string;
  mode: string;
  config: SourceFolder["config"];
}): Promise<Array<EnvSource>> => {
  const sourceFolderPath = join(root, defaults.srcDir, name);

  const envSources: Array<EnvSource> = [];

  for (const scope of ["frontend", "backend", "sidecar"] satisfies Array<
    EnvSource["scope"]
  >) {
    if (!config[scope]) {
      continue;
    }

    const {
      envDir,
      envPrefix = scope === "backend" || scope === "sidecar"
        ? "" // no prefix restriction by default, but user can add one
        : DEFAULT_ENV_PREFIX,
    } = { ...config[scope].viteConfig };

    if (envDir === false) {
      continue;
    }

    // not checking for empty prefixes here, Vite itself throws if one found,
    // even with `envDir: false`;
    // on backend/sidecar envPrefix already defaulted to "", no need to set it explicitly.
    const prefixes = [envPrefix].flat().filter((e) => typeof e === "string");

    const lookupDirs = envDir
      ? [resolve(sourceFolderPath, envDir)]
      : [root, sourceFolderPath];

    const matches = await glob(
      lookupDirs.map((dir) => join(dir, ".env*")),
      { cwd: root, absolute: true, deep: 2, onlyFiles: true },
    );

    const pick = (dir: string, name: string) => {
      const file = join(dir, name);
      return matches.includes(file) ? [file] : [];
    };

    /**
     * Location is the primary axis: every file of the source folder
     * outranks every file of the project root.
     * Inside one directory, files go from plain to scope-wide to mode-scoped.
     * */
    const envFiles = lookupDirs.flatMap((dir) => {
      return [
        ...plainEnvFilesFor(mode).flatMap((name) => pick(dir, name)),
        ...scopeEnvFilesFor(scope).flatMap((name) => pick(dir, name)),
        ...modeScopeEnvFilesFor(mode, scope).flatMap((name) => pick(dir, name)),
      ];
    });

    const parsedFiles: Array<[string, {}]> = [];

    for (const file of envFiles) {
      try {
        const parsed = parseEnv(await readFile(file, "utf8"));
        parsedFiles.push([file, parsed]);
      } catch (
        // biome-ignore lint: any
        error: any
      ) {
        console.warn(
          styleText(
            "red",
            `✗ Failed reading/parsing ${file.replace(root, ".")} file`,
          ),
        );
        console.error(error.message);
      }
    }

    const merged = expandEnv(
      // merge envs from all files
      Object.assign({}, ...parsedFiles.map(([, p]) => p)),
      // expand into a copy of process.env
      { ...process.env },
      // provider-applied keys are the loader's, not the shell's
      { preferParsed: appliedKeys },
    );

    for (const [file, parsed] of parsedFiles) {
      const visible = (key: string) => {
        return key in process.env === false || appliedKeys.has(key);
      };

      const matchesPrefix = (key: string) => {
        return prefixes.length
          ? prefixes.some((prefix) => key.startsWith(prefix))
          : true;
      };

      const env = Object.fromEntries(
        Object.keys(parsed).flatMap((key) => {
          return visible(key) && matchesPrefix(key) //
            ? [[key, merged[key]]]
            : [];
        }),
      );

      /**
       * Server-side values from the frontend's files:
       * the SSR child and the in-process test API need them,
       * while `import.meta.env` must not see them.
       * */
      const serverEnv =
        scope === "frontend"
          ? Object.fromEntries(
              Object.keys(parsed).flatMap((key) => {
                return visible(key) ? [[key, merged[key]]] : [];
              }),
            )
          : undefined;

      envSources.push({
        scope,
        file,
        env,
        ...(serverEnv ? { serverEnv } : {}),
      });
    }
  }

  return envSources;
};
