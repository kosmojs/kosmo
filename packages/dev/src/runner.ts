import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

import { transformWithOxc } from "vite";

import { defaults } from "@kosmojs/core";
import {
  createAliasPatterns,
  type ProjectSettings,
  pathResolver,
  renderToFile,
  type SourceFolder,
  type SourceFolderManifest,
} from "@kosmojs/lib";

import runTemplate from "#templates/run";

// what dist/run.js sends its parent once its port is bound; see templates/run.ts
export const RUNNER_LISTENING = "kosmo:listening";

export const folderManifestFactory = (
  sourceFolder: SourceFolder,
): SourceFolderManifest => {
  const {
    name,
    config: { frontend, backend },
  } = sourceFolder;
  return {
    name,
    ...(frontend?.base
      ? {
          frontend: {
            base: frontend.base,
            ssr: frontend?.ssr ? true : false,
          },
        }
      : {}),
    ...(backend?.base
      ? {
          backend: {
            base: backend.base,
            aliasPatterns: createAliasPatterns(backend?.alias),
          },
        }
      : {}),
  };
};

export const writeFolderManifest = async (
  projectSettings: ProjectSettings,
  sourceFolder: SourceFolder,
) => {
  const { createPath } = pathResolver(projectSettings, sourceFolder);
  const dir = createPath.distDir();
  await mkdir(dir, { recursive: true });
  await writeFile(
    resolve(dir, "kosmo.json"),
    JSON.stringify(folderManifestFactory(sourceFolder), undefined, 2),
    "utf8",
  );
};

export const runnerPath = ({ root, distDir }: ProjectSettings) => {
  return resolve(root, distDir || defaults.distDir, "run.js");
};

/**
 * The template is authored as TypeScript so it typechecks with the package;
 * the deployed file is plain JS. Stripping runs through the oxc transform
 * that vite already ships, once per process - preview redeploys after every rebuild.
 * */
const runnerCodeFactory = async (): Promise<string> => {
  const { code } = await transformWithOxc(runTemplate, "run.ts", {
    sourcemap: false,
  });
  return code || runTemplate;
};

/**
 * run.js is static - it holds no folder-specific data -
 * so rewriting it on every build, partial builds included, is idempotent.
 * */
export const deployRunner = async (projectSettings: ProjectSettings) => {
  const file = runnerPath(projectSettings);
  await renderToFile(file, await runnerCodeFactory(), { RUNNER_LISTENING });
  return file;
};
