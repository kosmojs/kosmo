import { describe, expect, test } from "vitest";

import { setupTestProject } from "../setup";

describe("HTTPError", async ({ afterAll }) => {
  const {
    //
    bootstrapProject,
    createApiRoutes,
    withApiResponse,
  } = await setupTestProject({ backend: "h3" });

  const teardown = await bootstrapProject(async () => {
    await createApiRoutes(
      [{ name: "core" }, { name: "native" }, { name: "tuple" }],
      ({ name }) => {
        if (name === "core") {
          return `
            import { defineRoute, HTTPError } from "_/api";

            export default defineRoute(({ GET }) => [
              GET(() => {
                throw new HTTPError([418, "core teapot"]);
              }),
            ]);
          `;
        }

        if (name === "native") {
          return `
            import { HTTPError } from "h3";

            import { defineRoute } from "_/api";

            export default defineRoute(({ GET }) => [
              GET(() => {
                throw new HTTPError({ status: 409, message: "native conflict" });
              }),
            ]);
          `;
        }

        return `
          import { defineRoute } from "_/api";

          export default defineRoute(({ GET }) => [
            GET(() => {
              throw [418, "raw tuple"];
            }),
          ]);
        `;
      },
    );
  });

  afterAll(teardown);

  test("classifies KosmoJS HTTPError", async () => {
    const { response } = await withApiResponse("core");

    expect(response.statusCode).toEqual(418);
    expect(response.body).toContain("core teapot");
  });

  test("still recognizes native H3 HTTPError", async () => {
    const { response } = await withApiResponse("native");

    expect(response.statusCode).toEqual(409);
    expect(response.body).toContain("native conflict");
  });

  test("does not special-case a raw tuple", async () => {
    const { response } = await withApiResponse("tuple");

    expect(response.statusCode).toEqual(500);
  });
});
