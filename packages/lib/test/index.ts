import { resolve } from "node:path";

import type { ProjectSettings, SourceFolder } from "@kosmojs/lib";

export const sourceFolder: SourceFolder = {
  name: "test",
  config: {},
  engines: [
    // providing a stub engine with options.resolveTypes
    {
      meta: { name: "" },
      factory() {
        return {
          meta: { name: "" },
          async seed() {},
          async watch() {},
          async build() {},
        };
      },
      options: { resolveTypes: true },
    },
  ],
  envSources: [],
};

export const project: ProjectSettings = {
  mode: "test",
  root: resolve(import.meta.dirname, "@fixtures/app"),
  sourceFolders: [sourceFolder],
  devHost: "",
  previewHost: "",
  distDir: "/dev/null",
};
