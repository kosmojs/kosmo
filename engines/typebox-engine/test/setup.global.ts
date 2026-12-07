import { rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";

import { defaults } from "@kosmojs/core";
import { routesFactory } from "@kosmojs/lib";

import { appRoot, project, sourceFolder } from ".";

const cleanup = () => {
  return rm(join(appRoot, defaults.varDir, defaults.libDir), {
    force: true,
    recursive: true,
  });
};

export default async () => {
  await cleanup();

  const { resolvers } = await routesFactory(project, sourceFolder);

  const resolvedRoutes = [];

  for (const { handler } of resolvers.values()) {
    resolvedRoutes.push(await handler());
  }

  for (const engine of sourceFolder.engines) {
    const instance = engine.factory(project, sourceFolder);
    await instance.seed();
    await instance.build?.(resolvedRoutes);
  }

  const routeNames = resolvedRoutes
    .flatMap(({ kind, entry }) => {
      return kind === "apiRoute" ? [entry.name] : [];
    })
    .sort();

  await writeFile(
    resolve(import.meta.dirname, "@fixtures/routes.ts"),
    `export type RouteName =\n  | ${routeNames.map((e) => JSON.stringify(e)).join("\n  | ")};`,
    "utf8",
  );

  return cleanup;
};
