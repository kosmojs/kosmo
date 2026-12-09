import { styleText } from "node:util";

import type {
  EngineSignature,
  FolderConfig,
  SourceFolder,
} from "@kosmojs/core";
import { containsPathTraversalPatterns } from "@kosmojs/lib";

import coreEngine from "@kosmojs/core-engine";
import fetchEngine from "@kosmojs/fetch-engine";
import h3Engine from "@kosmojs/h3-engine";
import honoEngine from "@kosmojs/hono-engine";
import koaEngine from "@kosmojs/koa-engine";
import mdxEngine from "@kosmojs/mdx-engine";
import openapiEngine from "@kosmojs/openapi-engine";
import reactEngine from "@kosmojs/react-engine";
import solidEngine from "@kosmojs/solid-engine";
import ssgEngine from "@kosmojs/ssg-engine";
import ssrEngine from "@kosmojs/ssr-engine";
import svelteEngine from "@kosmojs/svelte-engine";
import typeboxEngine from "@kosmojs/typebox-engine";
import vitestEngine from "@kosmojs/vitest-engine";
import vueEngine from "@kosmojs/vue-engine";

export {
  coreEngine,
  fetchEngine,
  h3Engine,
  honoEngine,
  koaEngine,
  mdxEngine,
  openapiEngine,
  reactEngine,
  solidEngine,
  ssgEngine,
  ssrEngine,
  svelteEngine,
  typeboxEngine,
  vitestEngine,
  vueEngine,
};

const frontendEngines = {
  react: reactEngine,
  solid: solidEngine,
  vue: vueEngine,
  svelte: svelteEngine,
  mdx: mdxEngine,
};

const backendEngines = {
  hono: honoEngine,
  h3: h3Engine,
  koa: koaEngine,
};

export const defineConfig = (
  origConfig: FolderConfig,
): Pick<SourceFolder, "config" | "engines"> => {
  const config = { ...origConfig };
  const { frontend, backend, sidecar, fetch, validation } = config;

  for (const key of ["frontend", "backend"] as const) {
    if (config[key]) {
      const { base } = config[key];
      let error: string | undefined;

      if (!base?.trim()) {
        error = `no base or invalid value provided`;
      } else if (!base.startsWith("/")) {
        error = `base should start with a slash`;
      } else if (containsPathTraversalPatterns(base)) {
        error = `base should not contain path traversal patterns`;
      }

      if (error) {
        throw new Error(styleText(["red"], `Invalid ${key} config - ${error}`));
      }

      config[key].base = base.replace(/\/+/g, "/").replace(/(.+)\/$/, "$1");
    }
  }

  const engines: Array<EngineSignature> = [];

  // core engine should run first
  engines.push(coreEngine());

  // then backend-related engines
  if (backend) {
    const stack =
      typeof backend.stack === "object" //
        ? backend.stack.name
        : backend.stack;

    if (backend.engine) {
      engines.push(backend.engine);
    } else {
      engines.push(backendEngines[stack](backend as never) as never);
    }
  }

  // validation covers request validation on the backend
  // and route validation (params/query) on the frontend
  if (validation && (backend || frontend)) {
    if (validation === true) {
      engines.push(typeboxEngine());
    } else {
      engines.push(typeboxEngine(validation as never));
    }
  }

  if (backend?.openapi) {
    "engine" in backend.openapi
      ? engines.push(backend.openapi.engine as never)
      : engines.push(openapiEngine(backend.openapi as never) as never);
  }

  // then frontend-related engines
  if (frontend) {
    const stack =
      typeof frontend.stack === "object" //
        ? frontend.stack.name
        : frontend.stack;

    // fetch engine should run before frontend
    if (fetch) {
      if (fetch === true) {
        engines.push(fetchEngine());
      } else if (fetch.engine) {
        engines.push(fetch.engine);
      }
    }

    if (frontend.engine) {
      engines.push(frontend.engine);
    } else {
      engines.push(frontendEngines[stack](frontend as never) as never);
    }

    if (frontend.ssr) {
      if (frontend.ssr === true) {
        engines.push(ssrEngine());
      } else if ("engine" in frontend.ssr) {
        engines.push(frontend.ssr.engine);
      } else {
        engines.push(ssrEngine(frontend.ssr as never));
      }
    }

    if (frontend.ssg) {
      if (frontend.ssg === true) {
        engines.push(ssgEngine());
      } else if (frontend.ssg.engine) {
        engines.push(frontend.ssg.engine);
      }
    }
  }

  if (backend?.test || frontend?.test || sidecar?.test) {
    engines.push(vitestEngine());
    if (!engines.some((e) => e.meta.slot === "fetch")) {
      // backend testing implies fetch clients
      engines.push(fetchEngine());
    }
  }

  return {
    config,
    engines,
  };
};
