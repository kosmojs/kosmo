import { describe, test } from "vitest";

import { createLoaderTests } from "../loader-factory";

const errorPage = `
  <script setup lang="ts">
  const props = defineProps<{
    kind: string;
    error: { target?: unknown; message?: string };
  }>();
  const error = props.error;
  </script>

  <template>
    <div
      data-loader-error
      :data-kind="props.kind"
      :data-target="String(error.target ?? '')"
      :data-message="error.message ?? ''"
    />
  </template>
`;

describe("loader", async ({ afterAll }) => {
  const { tests, teardown } = await createLoaderTests("vue", { errorPage });

  afterAll(teardown);

  for (const [name, runner] of tests) {
    test(name, runner);
  }
});
