import { describe, expect, test } from "vitest";

import { routes } from "../@fixtures/cascading-middleware";
import { setupTestProject } from "../setup";

describe("cascading middleware", async ({ afterAll }) => {
  const {
    //
    bootstrapProject,
    createApiRoutes,
    createApiRouteFiles,
    withApiResponse,
  } = await setupTestProject({ backend: "h3" });

  const teardown = await bootstrapProject(async () => {
    for (const route of routes) {
      if (route.file === "index") {
        await createApiRoutes(
          [route],
          `
            import { defineRoute } from "_/api";
            export default defineRoute<"${route.name}">(({ GET }) => [
              GET(async (event) => {
                return [ ...event.context.stack, "${route.name}/index" ];
              }),
            ]);
          `,
        );
      } else if (route.file === "use") {
        await createApiRouteFiles([route], async () => {
          return () => {
            return `
              import { use } from "_/api";
              export type UseT = { stack: Array<string> };
              export default [
                use<UseT>((event, next) => {
                  if (!event.context.stack) {
                    event.context.stack = [];
                  }
                  event.context.stack.push("${route.name}/use");
                  return next();
                }),
              ];
            `;
          };
        });
      }
    }
  });

  afterAll(teardown);

  for (const route of routes) {
    if (route.file !== "index") {
      continue;
    }
    test(route.name, async () => {
      const { response } = await withApiResponse([route.name, route.params]);
      expect(JSON.parse(response.body)).toEqual(route.use);
    });
  }
});
