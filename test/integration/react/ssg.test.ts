import { describe, test } from "vitest";

import { createTestGroups } from "../ssg-factory";

const testGroups = createTestGroups({
  frontend: "react",
  template({ name }) {
    return `
      export default function Page() {
        return <div id="content">{${JSON.stringify(name)}}</div>
      }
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
