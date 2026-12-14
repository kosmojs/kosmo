import { mkdir, readdir, rm, writeFile } from "node:fs/promises";

import { afterAll, describe, expect, test } from "vitest";

import { pathResolver } from "@kosmojs/lib";

import { setupTestProject } from "../setup";

describe("route assets under kosmo serve", async () => {
  const pageRouteSource = (name: string) => `
    import { defineRoute } from "_/pages";

    export default defineRoute<"${name}">();
  `;

  const apiRouteSource = (name: string) => `
    import { defineRoute } from "_/api";

    export default defineRoute<"${name}">(({ GET }) => [
      GET(async () => new Response(null, { status: 204 })),
    ]);
  `;

  const pageSource = (name: string) => `
    export default function Page() {
      return <div>${name}</div>;
    }
  `;

  const project = await setupTestProject({
    mode: "csr",
    frontend: "react",
    backend: "hono",
    beforeServe: async ({ createPath }) => {
      await mkdir(createPath.libAssets(), { recursive: true });
      await writeFile(
        createPath.libAssets("stale_asset.ts"),
        "export const stale = true;\n",
        "utf8",
      );
    },
  });

  const { createPath } = pathResolver(project.project, project.sourceFolder);
  const assetsDir = createPath.libAssets();

  const teardown = await project.bootstrapProject(async () => {
    await project.createPageRoutes(
      [{ name: "keep" }, { name: "doomed" }],
      ({ name }) => pageRouteSource(name),
    );

    await project.createPageRouteFiles(
      [
        { name: "keep", file: "page" },
        { name: "doomed", file: "page" },
      ],
      async ({ name }) => {
        return () => pageSource(name);
      },
    );

    await project.createApiRoutes(
      [{ name: "keepapi" }, { name: "doomedapi" }],
      ({ name }) => apiRouteSource(name),
    );
  });

  afterAll(async () => {
    await teardown();
  });

  const assetNames = async (): Promise<Array<string>> => {
    return (await readdir(assetsDir).catch(() => [])).filter((file) => {
      return file.endsWith(".ts");
    });
  };

  const hasAsset = async (prefix: string) => {
    return (await assetNames()).some((file) => {
      return file.startsWith(prefix);
    });
  };

  const eventually = async (
    predicate: () => Promise<boolean>,
  ): Promise<boolean> => {
    const deadline = Date.now() + 8000;
    let matched = await predicate();

    while (!matched && Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 100));
      matched = await predicate();
    }

    return matched;
  };

  const assetGone = async (prefix: string) => {
    return eventually(async () => !(await hasAsset(prefix)));
  };

  test("starting the dev server removes stale assets", async () => {
    expect(await hasAsset("stale_asset")).toBe(false);
    expect(await hasAsset("pages_keep_")).toBe(true);
  });

  test("deleting routes removes only their assets while the server runs", async () => {
    expect(await hasAsset("pages_keep_")).toBe(true);
    expect(await hasAsset("pages_doomed_")).toBe(true);
    expect(await hasAsset("api_keepapi_")).toBe(true);
    expect(await hasAsset("api_doomedapi_")).toBe(true);

    // let the file watcher arm after the initial serve
    await new Promise((resolve) => setTimeout(resolve, 1000));

    await rm(createPath.pages("doomed", "index.ts"), { force: true });

    expect(await assetGone("pages_doomed_")).toBe(true);

    await rm(createPath.api("doomedapi", "index.ts"), { force: true });

    expect(await assetGone("api_doomedapi_")).toBe(true);

    expect(await hasAsset("pages_keep_")).toBe(true);
    expect(await hasAsset("api_keepapi_")).toBe(true);
  });
});
