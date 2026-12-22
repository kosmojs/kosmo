import { resolve } from "node:path";

import { defineConfig } from "vitest/config";

import { defaults } from "./packages/kosmojs/pkg/index.js";
import plugins from "./plugins/index.js";

const setupFactory = (name, { alias, ...setup } = {}) => {
  return {
    extends: true,
    test: {
      name,
      bail: 1,
      alias: {
        ...alias,
        "#": "src",
        "virtual:kosmo/fetch-transport": resolve(
          import.meta.dirname,
          "test/stubs/fetch-transport.ts",
        ),
      },
      ...(name.startsWith("integration:")
        ? {
            root: "./test",
            testTimeout: 60_000,
            hookTimeout: 180_000,
          }
        : {
            root: resolve(import.meta.dirname, name),
            include: ["test/**/*.test.ts"],
            testTimeout: 5_000,
            hookTimeout: 60_000,
          }),
      ...setup,
    },
  };
};

export default defineConfig({
  plugins,
  test: {
    projects: [
      setupFactory("packages/kosmojs", {
        setupFiles: ["test/setup.ts"],
      }),

      setupFactory("packages/cli", {
        setupFiles: ["test/setup.ts"],
      }),

      setupFactory("packages/dev"),
      setupFactory("packages/lib"),

      setupFactory("engines/hono-engine", {
        setupFiles: ["test/setup.ts"],
        typecheck: {
          enabled: true,
          tsconfig: "test/tsconfig.json",
        },
      }),

      setupFactory("engines/h3-engine", {
        setupFiles: ["test/setup.ts"],
        typecheck: {
          enabled: true,
          tsconfig: "test/tsconfig.json",
        },
      }),

      setupFactory("engines/koa-engine", {
        setupFiles: ["test/setup.ts"],
        typecheck: {
          enabled: true,
          tsconfig: "test/tsconfig.json",
        },
      }),

      setupFactory("engines/openapi-engine", {
        testTimeout: 60_000,
        globalSetup: ["test/setup.global.ts"],
      }),

      setupFactory("engines/typebox-engine", {
        globalSetup: ["test/setup.global.ts"],
        alias: {
          [defaults.appPrefix]: "test/@fixtures/app",
          [defaults.appSrcPrefix]: "test/@fixtures/app/src",
          [defaults.appLibPrefix]: "test/@fixtures/app/var/lib",
        },
      }),

      setupFactory("engines/solid-engine", {
        typecheck: {
          enabled: true,
          tsconfig: "test/tsconfig.json",
        },
      }),
      setupFactory("engines/react-engine", {
        typecheck: {
          enabled: true,
          tsconfig: "test/tsconfig.json",
        },
      }),
      setupFactory("engines/vue-engine", {
        typecheck: {
          enabled: true,
          tsconfig: "test/tsconfig.json",
        },
      }),
      setupFactory("engines/svelte-engine", {
        typecheck: {
          enabled: true,
          tsconfig: "test/tsconfig.json",
        },
      }),
      setupFactory("engines/mdx-engine", {
        typecheck: {
          enabled: true,
          tsconfig: "test/tsconfig.json",
        },
      }),

      setupFactory("integration:cli", {
        testTimeout: 60_000,
        include: ["integration/cli/*.test.ts"],
      }),

      setupFactory("integration:backend", {
        include: ["integration/{hono,h3,koa}/*.test.ts"],
        provide: {
          MODE: "backend",
        },
      }),

      setupFactory("integration:csr", {
        include: ["integration/{react,solid,vue,svelte,mdx}/*.test.ts"],
        exclude: ["integration/*/ssg.test.ts"],
        provide: {
          MODE: "csr",
        },
      }),

      setupFactory("integration:ssr", {
        include: ["integration/{react,solid,vue,svelte,mdx}/*.test.ts"],
        exclude: ["integration/*/ssg.test.ts"],
        provide: {
          MODE: "ssr",
        },
      }),

      setupFactory("integration:ssg", {
        include: ["integration/{react,solid,vue,svelte,mdx}/ssg.test.ts"],
        provide: {
          MODE: "ssg",
        },
      }),

      setupFactory("integration:sidecar", {
        include: ["integration/sidecar/*.test.ts"],
      }),

      setupFactory("integration:vitest", {
        include: ["integration/vitest/*.test.ts"],
      }),

      // picks its own modes per test file, so no MODE is provided
      setupFactory("integration:paths", {
        include: ["integration/paths/*.test.ts"],
      }),

      // picks its own modes per test file, so no MODE is provided
      setupFactory("integration:env", {
        include: ["integration/env/*.test.ts"],
      }),

      setupFactory("integration:dev", {
        include: ["integration/dev/*.test.ts"],
        // Every file starts dev servers, watchers and builds;
        // running them in parallel starves the file-watcher and request timeouts.
        fileParallelism: false,
      }),
    ],
  },
});
