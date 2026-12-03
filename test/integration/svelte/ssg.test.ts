import { describe, test } from "vitest";

import { createTestGroups } from "../ssg-factory";

const testGroups = createTestGroups({
  frontend: "svelte",
  template({ name }) {
    return `
      <script lang="ts">
        // template-only component
      </script>

      <div id="content">{${JSON.stringify(name)}}</div>
    `;
  },
  renderModes: ["string"],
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
