import { describe, test } from "vitest";

import { createLoaderTests } from "../loader-factory";

describe("loader", async ({ afterAll }) => {
  const { tests, teardown } = await createLoaderTests("svelte");

  afterAll(teardown);

  for (const [name, runner] of tests) {
    test(name, runner);
  }
});
