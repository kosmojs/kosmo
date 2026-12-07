import { describe, test } from "vitest";

import { createTestGroups } from "../validation-factory";

const richError = (name: string) => `
    <script lang="ts">
      import type { PageErrorProps } from "@kosmojs/core";

      let { kind, error, params, query }: PageErrorProps = $props();
      const e = error as any;
    </script>

    <div
      data-error="${name}"
      data-kind={kind}
      data-target={String(e.target ?? "")}
      data-route={String(e.route ?? "")}
      data-message={e.message ?? ""}
      data-errors={JSON.stringify(e.errors ?? [])}
      data-params={JSON.stringify(params ?? {})}
      data-query={JSON.stringify(query ?? {})}
    ></div>
  `;

const testGroups = createTestGroups("svelte", {
  templateFactory: (name) => {
    if (name === "validation/before-loader") {
      return `
        <script module lang="ts">
          import { HTTPError } from "@kosmojs/core/errors";

          export const loader = ({
            searchParams,
          }: {
            searchParams: Record<string, unknown>;
          }) => {
            if (searchParams.filter !== "known") {
              throw new HTTPError([400, "loader should not run"]);
            }

            return null;
          };
        </script>

        <div data-page="before-loader"></div>
      `;
    }

    if (name === "validation/no-hooks") {
      return `<div data-page="no-hooks"></div>`;
    }

    return `
      <script lang="ts">
        import { useParams, useSearchParams } from "_/use";

        const params = useParams<"${name}">();
        const query = useSearchParams<"${name}">();
      </script>

      <div
        data-page="validation"
        data-id={String(params.id)}
        data-id-type={typeof params.id}
        data-page-number={String(query.page)}
        data-page-type={typeof query.page}
        data-active={String(query.active)}
        data-active-type={typeof query.active}
      >
        <pre data-result>{JSON.stringify({ params, query })}</pre>
      </div>
    `;
  },
  errorTemplateFactory: (name) =>
    ["props", "before-loader"].includes(name)
      ? richError(name)
      : `<div data-error="${name}"></div>`,
  layoutTemplateFactory: (name) => {
    if (name === "validation/layout") {
      return `
        <script lang="ts">
          import type { Snippet } from "svelte";

          let { children }: { children: Snippet } = $props();
        </script>

        <div data-layout="layout">{@render children()}</div>
      `;
    }

    return undefined;
  },
  extension: "svelte",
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
