import { mkdir, readdir, rm, writeFile } from "node:fs/promises";

import { afterAll, describe, expect, test } from "vitest";

import { pathResolver } from "@kosmojs/lib";

import { setupTestProject } from "../setup";
import { kosmoBin, run } from ".";

/**
 * A removed route's assets must not survive the next `build` or `typecheck`;
 * both writes the remaining entries from scratch.
 * */
describe("route asset cleanup on build and typecheck", async () => {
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

  const project = await setupTestProject({
    frontend: "react",
    backend: "hono",
  });

  const { createPath } = pathResolver(project.project, project.sourceFolder);
  const assetsDir = createPath.libAssets();
  const folderName = project.sourceFolder.name;

  const writePageRoute = async (name: string) => {
    const routeDir = createPath.pages(name);

    await mkdir(routeDir, { recursive: true });

    await writeFile(
      createPath.pages(name, "index.ts"),
      pageRouteSource(name),
      "utf8",
    );

    await writeFile(
      createPath.pages(name, "page.tsx"),
      `export default function Page() { return <div>${name}</div>; }\n`,
      "utf8",
    );
  };

  const writeApiRoute = async (name: string) => {
    const routeDir = createPath.api(name);

    await mkdir(routeDir, { recursive: true });

    await writeFile(
      createPath.api(name, "index.ts"),
      apiRouteSource(name),
      "utf8",
    );
  };

  const hasAsset = async (prefix: string) => {
    const files = await readdir(assetsDir);
    return files.some((file) => file.startsWith(prefix));
  };

  const teardown = await project.bootstrapProject(async () => {
    await writePageRoute("keep");
    await writePageRoute("buildpage");
    await writePageRoute("typepage");
    await writeApiRoute("keepapi");
    await writeApiRoute("buildapi");
    await writeApiRoute("typeapi");
  });

  afterAll(async () => {
    await teardown();
  });

  test("build removes assets for deleted routes", async () => {
    expect(await hasAsset("pages_keep_")).toBe(true);
    expect(await hasAsset("pages_buildpage_")).toBe(true);
    expect(await hasAsset("api_keepapi_")).toBe(true);
    expect(await hasAsset("api_buildapi_")).toBe(true);

    await rm(createPath.pages("buildpage", "index.ts"));
    await rm(createPath.api("buildapi", "index.ts"));

    const rebuilt = await run(
      kosmoBin,
      ["build", folderName],
      project.project.root,
    );
    expect(rebuilt.code, rebuilt.stderr).toEqual(0);

    expect(await hasAsset("pages_buildpage_")).toBe(false);
    expect(await hasAsset("api_buildapi_")).toBe(false);
    expect(await hasAsset("pages_keep_")).toBe(true);
    expect(await hasAsset("api_keepapi_")).toBe(true);

    expect(await hasAsset("pages_typepage_")).toBe(true);
    expect(await hasAsset("api_typeapi_")).toBe(true);
  });

  test("typecheck removes assets for deleted routes", async () => {
    await rm(createPath.pages("typepage", "index.ts"));
    await rm(createPath.api("typeapi", "index.ts"));

    const checked = await run(
      kosmoBin,
      ["typecheck", folderName],
      project.project.root,
    );
    expect(checked.code, checked.stderr).toEqual(0);

    expect(await hasAsset("pages_typepage_")).toBe(false);
    expect(await hasAsset("api_typeapi_")).toBe(false);
    expect(await hasAsset("pages_keep_")).toBe(true);
    expect(await hasAsset("api_keepapi_")).toBe(true);
  });
});
