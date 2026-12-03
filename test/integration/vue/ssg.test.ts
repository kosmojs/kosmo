import { describe, test } from "vitest";

import { createTestGroups } from "../ssg-factory";

const testGroups = createTestGroups({
  frontend: "vue",
  template({ name }) {
    return `
      <script setup lang="ts">
        // template-only component
      </script>

      <template>
        <div id="content">${name}</div>
      </template>
    `;
  },
});

for (const { name, createHarness } of testGroups) {
  describe(name, async ({ afterAll }) => {
    const { tests, teardown } = await createHarness();

    afterAll(teardown);

    for (const { name, runner } of tests) {
      test(name, runner);
    }
  });
}
