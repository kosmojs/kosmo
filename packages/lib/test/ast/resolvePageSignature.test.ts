import { describe, expect, test } from "vitest";

import { astFactory, parseSource } from "@kosmojs/lib";

const route = {
  id: "users_id_123",
  name: "users/[id]",
  fileFullpath: "/app/src/test/pages/users/[id]/index.ts",
};

const importPathResolver = (path: string) => path;

describe("resolvePageSignature", () => {
  const { resolvePageSignature } = astFactory();

  test("no generics", ({ task }) => {
    const signature = resolvePageSignature(route, {
      importPathResolver,
      sourceFile: parseSource(`${task.id}.ts`, `export default defineRoute();`),
    });

    expect(signature.paramsRefinements).toBeUndefined();
    expect(signature.validationDefinitions).toEqual([]);
    expect(signature.typeDeclarations).toEqual([]);
    expect(signature.loaderType).toBeUndefined();
  });

  test("params and query", ({ task }) => {
    const signature = resolvePageSignature(route, {
      importPathResolver,
      sourceFile: parseSource(
        `${task.id}.ts`,
        `export default defineRoute<"users/[id]", [number], { page?: number }>();`,
      ),
    });

    expect(signature.paramsRefinements).toEqual([{ index: 0, text: "number" }]);
    expect(signature.validationDefinitions).toEqual([
      {
        target: "query",
        schema: {
          id: expect.stringMatching(/^QueryTPage/),
          text: "{ page?: number }",
        },
      },
    ]);
    expect(signature.loaderType).toBeUndefined();
  });

  test("loader data as the fourth generic", ({ task }) => {
    const signature = resolvePageSignature(route, {
      importPathResolver,
      sourceFile: parseSource(
        `${task.id}.ts`,
        [
          `type User = { id: number; name: string };`,
          `export default defineRoute<"users/[id]", [number], {}, User>();`,
        ].join("\n"),
      ),
    });

    expect(signature.paramsRefinements).toEqual([{ index: 0, text: "number" }]);
    expect(signature.validationDefinitions).toEqual([]);
    expect(signature.loaderType).toEqual({
      id: expect.stringMatching(/^LoaderDataT/),
      text: "User",
    });
    expect(signature.typeDeclarations).toEqual([
      {
        typeAliasDeclaration: { name: "User" },
        text: "type User = { id: number; name: string };",
      },
    ]);
  });

  test("loader data preserves complex inline types", ({ task }) => {
    const signature = resolvePageSignature(route, {
      importPathResolver,
      sourceFile: parseSource(
        `${task.id}.ts`,
        `export default defineRoute<
          "users/[id]",
          [number],
          { page?: number },
          { user: User; items: Array<{ id: number }> }
        >();`,
      ),
    });

    expect(signature.loaderType).toEqual({
      id: expect.stringMatching(/^LoaderDataT/),
      text: "{ user: User; items: Array<{ id: number }> }",
    });
  });

  test("keeps type declarations reachable from the query", ({ task }) => {
    const signature = resolvePageSignature(route, {
      importPathResolver,
      sourceFile: parseSource(
        `${task.id}.ts`,
        [
          `type PageNumber = number;`,
          `export default defineRoute<"users/[id]", [number], { page?: PageNumber }>();`,
        ].join("\n"),
      ),
    });

    expect(signature.typeDeclarations).toEqual([
      {
        typeAliasDeclaration: { name: "PageNumber" },
        text: "type PageNumber = number;",
      },
    ]);
    expect(signature.validationDefinitions[0]?.schema.text).toBe(
      "{ page?: PageNumber }",
    );
  });

  test("rejects a query type hidden behind an alias", ({ task }) => {
    expect(() => {
      resolvePageSignature(route, {
        importPathResolver,
        sourceFile: parseSource(
          `${task.id}.ts`,
          [
            `type Query = { page?: number };`,
            `export default defineRoute<"users/[id]", [number], Query>();`,
          ].join("\n"),
        ),
      });
    }).toThrow(/must be written inline/);
  });

  test("an empty query object declares no query validation", ({ task }) => {
    const signature = resolvePageSignature(route, {
      importPathResolver,
      sourceFile: parseSource(
        `${task.id}.ts`,
        `export default defineRoute<"users/[id]", [number], {}>();`,
      ),
    });

    expect(signature.validationDefinitions).toEqual([]);
  });
});
