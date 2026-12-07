import { describe, test } from "vitest";

import { createTestGroups } from "../validation-factory";

const richError = (name: string) => `
    <script setup lang="ts">
    const props = defineProps<{
      kind: string;
      error: any;
      params?: Record<string, unknown>;
      query?: Record<string, unknown>;
      reset?: () => void;
    }>();
    const error = props.error;
    </script>

    <template>
      <div
        data-error="${name}"
        :data-kind="props.kind"
        :data-target="String(error.target ?? '')"
        :data-route="String(error.route ?? '')"
        :data-message="error.message ?? ''"
        :data-errors="JSON.stringify(error.errors ?? [])"
        :data-params="JSON.stringify(props.params ?? {})"
        :data-query="JSON.stringify(props.query ?? {})"
      />
    </template>
  `;

const testGroups = createTestGroups("vue", {
  templateFactory: (name) => {
    if (name === "validation/before-loader") {
      return `
        <script lang="ts">
        import type { RouteLocationNormalized } from "vue-router";
        import { HTTPError } from "@kosmojs/core/errors";

        export const loader = (route: RouteLocationNormalized) => {
          if (route.query.filter !== "known") {
            throw new HTTPError([400, "loader should not run"]);
          }

          return null;
        };

        export default {};
        </script>

        <template>
          <div data-page="before-loader" />
        </template>
      `;
    }

    if (name === "validation/no-hooks") {
      return `
        <template>
          <div data-page="no-hooks" />
        </template>
      `;
    }

    return `
      <script setup lang="ts">
      import { useParams, useSearchParams } from "_/use";

      const params = useParams<"${name}">();
      const query = useSearchParams<"${name}">();
      </script>

      <template>
        <div
          data-page="validation"
          :data-id="String(params.id)"
          :data-id-type="typeof params.id"
          :data-page-number="String(query.page)"
          :data-page-type="typeof query.page"
          :data-active="String(query.active)"
          :data-active-type="typeof query.active"
        >
          <pre data-result>{{ JSON.stringify({ params, query }) }}</pre>
        </div>
      </template>
    `;
  },
  errorTemplateFactory: (name) =>
    ["props", "layout-fail", "layout-loader", "before-loader"].includes(name)
      ? richError(name)
      : `
        <template>
          <div data-error="${name}" />
        </template>
      `,
  layoutTemplateFactory: (name) => {
    if (name === "validation/layout") {
      return `
        <template>
          <div data-layout="layout"><router-view /></div>
        </template>
      `;
    }

    if (name === "validation/[id]/layout-only") {
      return `
        <script setup lang="ts">
        import { useSearchParams } from "_/use";

        useSearchParams();
        </script>

        <template>
          <div data-layout="ancestor"><router-view /></div>
        </template>
      `;
    }

    if (name === "validation/layout-fail") {
      return `
        <script setup lang="ts">
        import { useSearchParams } from "_/use";

        useSearchParams();
        </script>

        <template>
          <div data-layout="fail"><router-view /></div>
        </template>
      `;
    }

    if (name === "validation/layout-loader") {
      return `
        <script lang="ts">
        import { HTTPError } from "@kosmojs/core/errors";

        export async function loader() {
          throw new HTTPError([503, "layout loader failed"]);
        }

        export default { name: "LayoutLoader" };
        </script>

        <template>
          <div data-layout="loader"><router-view /></div>
        </template>
      `;
    }

    return undefined;
  },
  extension: "vue",
  supportsLayoutFailure: true,
  supportsLayoutLoaderFailure: true,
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
