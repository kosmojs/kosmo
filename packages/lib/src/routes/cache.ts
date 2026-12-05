import { readFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";

import crc from "crc/crc32";

import type {
  ApiRouteResolverCache,
  PageRouteResolverCache,
  RouteResolverCacheFactory,
} from "@kosmojs/core";

import { pathExists } from "../paths";
import { renderToFile } from "../render";

/**
 * Cache version;
 * used to invalidate stale cache files when cache schema updated
 * */
const VERSION = "002";

export const cacheFactory: RouteResolverCacheFactory = ({
  projectRoot,
  cacheDir,
  route,
  extraContext,
}) => {
  const cacheFile = join(cacheDir, dirname(route.file), "typemap.json");

  const validateCache = async (
    cache: ApiRouteResolverCache | PageRouteResolverCache,
  ) => {
    if (!cache?.hash) {
      return;
    }

    if (!cache.typeDeclarations || !cache.referencedFiles) {
      // incomplete cache
      return;
    }

    const hash = await generateFileHash(route.fileFullpath, {
      ...extraContext,
    });

    if (!identicalHashSum(cache.hash, hash)) {
      // route itself updated
      return;
    }

    for (const [file, hash] of Object.entries(cache.referencedFiles)) {
      if (
        !identicalHashSum(
          hash as never,
          await generateFileHash(resolve(projectRoot, file)),
        )
      ) {
        // some referenced file updated
        return;
      }
    }

    return cache;
  };

  return {
    async get(opt?: { validate?: boolean }) {
      if (await pathExists(cacheFile)) {
        try {
          const cache = JSON.parse(await readFile(cacheFile, "utf8"));
          return opt?.validate //
            ? validateCache(cache)
            : cache;
        } catch (_e) {}
      }
      return undefined;
    },

    async set(cache) {
      const hash = await generateFileHash(route.fileFullpath, {
        ...extraContext,
      });

      const referencedFiles: Record<string, number> = {};

      for (const file of cache.referencedFiles) {
        referencedFiles[
          // Strip project root to ensure cached paths are relative
          // and portable across environments (CI, local, etc.)
          file.replace(`${projectRoot}/`, "")
        ] = await generateFileHash(file);
      }

      const value = { ...cache, hash, referencedFiles };

      /**
       * use renderToFile to skip the write when nothing changed.
       * Two kosmo processes on one project resolve the same routes to the same bytes,
       * so this keeps them from rewriting each other's cache files.
       * */
      await renderToFile(
        cacheFile,
        JSON.stringify(value, undefined, 2),
        {},
        { render: (content) => content },
      );

      return value as never;
    },
  };
};

const generateFileHash = async (
  file: string,
  extraContext?: object,
): Promise<number> => {
  let fileContent: string | undefined;
  try {
    fileContent = await readFile(file, "utf8");
  } catch (_e) {
    // file could be deleted since last build
    return 0;
  }
  return fileContent
    ? crc(
        JSON.stringify({
          ...extraContext,
          [VERSION]: fileContent,
        }),
      )
    : 0;
};

// return true if sums are identical
const identicalHashSum = (a: number, b: number) => {
  return a === b;
};
