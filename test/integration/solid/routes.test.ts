import { describe, test } from "vitest";

import { createTestGroups } from "../routes-factory";

const testGroups = createTestGroups("solid", {
  templateFactory: (name) => `
    export default function Page() {
      return <div data-page-marker="${name}">${name}</div>;
    }
  `,
  extension: "tsx",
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
