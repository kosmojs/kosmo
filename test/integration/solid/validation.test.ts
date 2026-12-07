import { describe, test } from "vitest";

import { createTestGroups } from "../validation-factory";

const richError = (name: string) => `
    import type { PageErrorProps } from "@kosmojs/core";

    export default function ErrorPage(props: PageErrorProps) {
      const error = props.error as any;

      return (
        <div
          data-error="${name}"
          data-kind={props.kind}
          data-target={String(error.target ?? "")}
          data-route={String(error.route ?? "")}
          data-message={error.message ?? ""}
          data-errors={JSON.stringify(error.errors ?? [])}
          data-params={JSON.stringify(props.params ?? {})}
          data-query={JSON.stringify(props.query ?? {})}
        />
      );
    }
  `;

const testGroups = createTestGroups("solid", {
  templateFactory: (name) => {
    if (name === "validation/before-loader") {
      return `
        import type { RoutePreloadFuncArgs } from "@solidjs/router";
        import { HTTPError } from "@kosmojs/core/errors";

        export const preload = ({ location }: RoutePreloadFuncArgs) => {
          const filter = new URL(location.search, "http://localhost").searchParams.get(
            "filter",
          );

          if (filter !== "known") {
            throw new HTTPError([400, "loader should not run"]);
          }

          return null;
        };

        export default function Page() {
          return <div data-page="before-loader" />;
        }
      `;
    }

    if (name === "validation/no-hooks") {
      return `
        export default function Page() {
          return <div data-page="no-hooks" />;
        }
      `;
    }

    return `
      import { useParams, useSearchParams } from "_/use";

      export default function Page() {
        const params = useParams<"${name}">();
        const query = useSearchParams<"${name}">();

        return (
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
        );
      }
    `;
  },
  errorTemplateFactory: (name) =>
    ["props", "layout-fail", "before-loader"].includes(name)
      ? richError(name)
      : `
        export default function ErrorPage() {
          return <div data-error="${name}" />;
        }
      `,
  layoutTemplateFactory: (name) => {
    if (name === "validation/layout") {
      return `
        import type { ParentComponent } from "solid-js";

        const Layout: ParentComponent = (props) => {
          return <div data-layout="layout">{props.children}</div>;
        };

        export default Layout;
      `;
    }

    if (name === "validation/[id]/layout-only") {
      return `
        import type { ParentComponent } from "solid-js";
        import { useSearchParams } from "_/use";

        const Layout: ParentComponent = (props) => {
          useSearchParams().page;
          return <div data-layout="ancestor">{props.children}</div>;
        };

        export default Layout;
      `;
    }

    if (name === "validation/layout-fail") {
      return `
        import type { ParentComponent } from "solid-js";
        import { useSearchParams } from "_/use";

        const Layout: ParentComponent = (props) => {
          // Solid's hooks are lazy proxies - read a key to validate
          useSearchParams().page;
          return <div data-layout="fail">{props.children}</div>;
        };

        export default Layout;
      `;
    }

    return undefined;
  },
  extension: "tsx",
  supportsLayoutFailure: true,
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
