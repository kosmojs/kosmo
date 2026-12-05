import { resolve } from "node:path";

import type { ProjectSettings, SourceFolder } from "@kosmojs/lib";

import coreEngine from "@kosmojs/core-engine";

import openapiEngine from "#/index";

export { defineRoute } from "@kosmojs/koa-engine/lib";

export const openapiOptions = {
  openapi: "3.1.0",
  info: {
    title: "test",
    version: "0.0.0",
  },
  servers: [{ url: "http://localhost:8080" }],
};

export const sourceFolder: SourceFolder = {
  name: "test",
  config: {},
  engines: [
    coreEngine(),
    openapiEngine({
      outfile: "",
      openapi: "3.1.0",
      info: {
        title: "",
        version: "",
      },
      servers: [],
    }),
  ],
  envSources: [],
};

export const project: ProjectSettings = {
  mode: "test",
  root: resolve(import.meta.dirname, "@fixtures/app"),
  sourceFolders: [sourceFolder],
  devHost: "",
  previewHost: "",
  distDir: "",
};
