import { describe, test } from "vitest";

import { createTestGroups } from "../routes-factory";

const testGroups = createTestGroups("vue", {
  templateFactory: (name) => `
    <template>
      <div data-page-marker="${name}">${name}</div>
    </template>
  `,
  extension: "vue",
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
