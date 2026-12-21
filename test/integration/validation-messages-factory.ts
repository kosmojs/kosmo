import type { BACKENDS } from "kosmojs";
import type { TestFunction } from "vitest";

import { setupTestProject } from "./setup";

type Backend = keyof typeof BACKENDS;
type TestEntry = [name: string, runner: TestFunction];

export type TestGroup = {
  name: string;
  createHarness: () => Promise<{
    tests: Array<TestEntry>;
    teardown: () => Promise<void>;
  }>;
};

const respond: Record<Backend, (body: string) => string> = {
  hono: (body) => `return ctx.json(${body});`,
  h3: (body) => `return ${body};`,
  koa: (body) => `ctx.body = ${body};`,
};

export const createTestGroups = (backend: Backend): Array<TestGroup> => {
  const createHarness = async () => {
    const { bootstrapProject, createApiRoutes, withApiResponse } =
      await setupTestProject(
        { backend },
        {
          validation: {
            messages: {
              en: {
                STRING_MIN_LENGTH: "EN minimum %d characters",
              },
              de: {
                STRING_MIN_LENGTH: "DE mindestens %d Zeichen",
              },
              default: "de",
              cookie: "locale",
            },
          },
        },
      );

    const teardown = await bootstrapProject(async () => {
      await createApiRoutes([{ name: "validation-messages" }], () => {
        return `
          import { defineRoute } from "_/api";

          export default defineRoute(({ GET }) => [
            GET<{
              query: {
                name: VRefine<string, { minLength: 5 }>;
                age?: VRefine<number, { minimum: 10 }>;
              };
            }>((ctx) => {
              ${respond[backend]("{ ok: true }")}
            }),
          ]);
        `;
      });
    });

    const request = async (
      searchParams: Record<string, string>,
      headers: Record<string, string> = {},
    ) => {
      const { response } = await withApiResponse("validation-messages", {
        searchParams,
        headers: {
          accept: "application/json",
          ...headers,
        },
      });
      const body = JSON.parse(response.body as string) as { error: string };
      return { response, error: body.error };
    };

    const tests: Array<TestEntry> = [
      [
        "uses the configured default language without a cookie",
        async ({ expect }) => {
          const { response, error } = await request({ name: "hi" });

          expect(response.statusCode).toBe(400);
          expect(error).toContain("DE mindestens 5 Zeichen");
          expect(error).not.toContain("must be at least");
        },
      ],

      [
        "reads the configured cookie name",
        async ({ expect }) => {
          const customCookie = await request(
            { name: "hi" },
            { cookie: "locale=en" },
          );
          expect(customCookie.error).toContain("EN minimum 5 characters");

          // a different cookie name is ignored, keeping the default language
          const wrongCookie = await request(
            { name: "hi" },
            { cookie: "lang=en" },
          );
          expect(wrongCookie.error).toContain("DE mindestens 5 Zeichen");
        },
      ],

      [
        "falls back to the configured default for unsupported cookies",
        async ({ expect }) => {
          const { error } = await request(
            { name: "hi" },
            { cookie: "locale=fr" },
          );

          expect(error).toContain("DE mindestens 5 Zeichen");
          expect(error).not.toContain("EN minimum");
        },
      ],

      [
        "keeps language pack defaults alongside configured overrides",
        async ({ expect }) => {
          const { error } = await request(
            { name: "valid", age: "5" },
            { cookie: "locale=de" },
          );

          expect(error).toContain("muss >= 10 sein");
          expect(error).not.toContain("must be");
        },
      ],

      [
        "localizes request validation errors",
        async ({ expect }) => {
          const { error } = await request(
            { name: "hi" },
            { cookie: "locale=en" },
          );

          expect(error).toContain("EN minimum 5 characters");
          expect(error).not.toContain("DE mindestens");
        },
      ],
    ];

    return { tests, teardown };
  };

  return [{ name: `${backend}: validation messages`, createHarness }];
};
