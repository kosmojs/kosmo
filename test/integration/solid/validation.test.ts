import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";

import { createProject } from "create-kosmo";
import { DEFAULT_HOST } from "kosmojs";
import { describe, expect, inject, test } from "vitest";

import { createSourceFolder } from "@kosmojs/cli";
import { findFreePortRange } from "@kosmojs/lib";

import { dependencies } from "../../package.json";
import { installDependencies, pkgsDir } from "..";
import { spawnNode, waitFor } from "../processes";
import { createTestGroups } from "../validation-factory";

const mode = inject("MODE");

const richError = (name: string) => `
    import type { PageErrorProps } from "kosmojs";

    export default function ErrorPage(props: PageErrorProps) {
      const error = props.error as any;

      return (
        <div
          data-error="${name}"
          data-kind={props.kind}
          data-target={String(error.target ?? "")}
          data-route={String(error.route ?? "")}
          data-message={error.message ?? ""}
          data-errors={JSON.stringify(error.errors ?? [])}
          data-params={JSON.stringify(props.params ?? {})}
          data-query={JSON.stringify(props.query ?? {})}
        />
      );
    }
  `;

const testGroups = createTestGroups("solid", {
  templateFactory: (name) => {
    if (name === "validation/before-loader") {
      return `
        export default function Page() {
          return <div data-page="before-loader" />;
        }
      `;
    }

    if (name === "validation/no-hooks") {
      return `
        export default function Page() {
          return <div data-page="no-hooks" />;
        }
      `;
    }

    return `
      import { useParams, useSearchParams } from "_/use";

      export default function Page() {
        const [params] = useParams<"${name}">();
        const [query] = useSearchParams<"${name}">();

        return (
          <div
            data-page="validation"
            data-id={String(params.id)}
            data-id-type={typeof params.id}
            data-page-number={String(query.page)}
            data-page-type={typeof query.page}
            data-active={String(query.active)}
            data-active-type={typeof query.active}
          >
            <pre data-result>{JSON.stringify({ params, query })}</pre>
          </div>
        );
      }
    `;
  },
  errorTemplateFactory: (name) =>
    ["props", "before-loader"].includes(name)
      ? richError(name)
      : `
        export default function ErrorPage() {
          return <div data-error="${name}" />;
        }
      `,
  layoutTemplateFactory: (name) => {
    if (name === "validation/layout") {
      return `
        import type { ParentComponent } from "solid-js";

        const Layout: ParentComponent = (props) => {
          return <div data-layout="layout">{props.children}</div>;
        };

        export default Layout;
      `;
    }

    return undefined;
  },
  extension: "tsx",
});

for (const { name, createHarness } of testGroups) {
  describe(name, async ({ afterAll }) => {
    const { tests, teardown } = await createHarness();

    afterAll(teardown);

    for (const [path, runner] of tests) {
      test(path, runner);
    }
  });
}

if (mode === "ssr") {
  describe("validation (production build)", async ({ afterAll }) => {
    const tempDir = await mkdtemp(resolve(tmpdir(), ".kosmojs-solid-"));
    const root = resolve(tempDir, "app");
    const host = DEFAULT_HOST;
    const [port] = await findFreePortRange(host, 1);

    let serverPid: number | undefined;

    afterAll(async () => {
      if (serverPid !== undefined) {
        try {
          process.kill(serverPid, "SIGKILL");
        } catch {
          // gone already
        }
      }
      await rm(tempDir, { recursive: true, force: true });
    });

    await createProject(root, {
      devHost: `${host}:${port}`,
      previewHost: "/dev/null",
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

    await createSourceFolder(
      root,
      { name: "test", frontend: "solid" },
      { frontend: { base: "/", ssr: true } },
    );

    const routeDir = resolve(root, "src/test/pages/production-validation/[id]");
    await mkdir(routeDir, { recursive: true });

    await writeFile(
      resolve(routeDir, "index.ts"),
      `
        import { defineRoute } from "_/pages";
        export default defineRoute<"production-validation/[id]", [number]>();
      `,
      "utf8",
    );

    await writeFile(
      resolve(routeDir, "page.tsx"),
      `
        export default function Page() {
          return <div data-page="production-validation">ok</div>;
        }
      `,
      "utf8",
    );

    await writeFile(
      resolve(routeDir, "error.tsx"),
      `
        export default function ErrorPage() {
          return <div data-error="validation">validation error</div>;
        }
      `,
      "utf8",
    );

    await installDependencies(root);

    const build = spawnNode(
      [resolve(pkgsDir, "cli/pkg/cli.js"), "build"],
      root,
      { env: { NODE_ENV: "production" } },
    );

    const buildExit = await build.waitForExit(120_000);

    if (buildExit.code !== 0) {
      throw new Error(`build failed:\n${build.output()}`);
    }

    const server = spawnNode(
      [
        resolve(root, "dist/test/ssr/server.js"),
        "--host",
        host,
        "--port",
        String(port),
      ],
      root,
      { env: { NODE_ENV: "production" } },
    );

    serverPid = server.pid;

    test("a validation error renders its error file with its status", async () => {
      const response = await waitFor(
        async () => {
          try {
            return await fetch(
              `http://${host}:${port}/production-validation/abc`,
            );
          } catch {
            return undefined;
          }
        },
        {
          timeout: 30_000,
          message: `SSR server to answer:\n${server.output()}`,
        },
      );
      const body = await response.text();

      expect(response.status).toBe(404);
      expect(body).toContain('data-error="validation"');
      expect(body).not.toContain('data-page="production-validation"');
    });
  });
}
