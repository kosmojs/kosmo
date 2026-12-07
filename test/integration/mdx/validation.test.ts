import { describe, test } from "vitest";

import { createTestGroups } from "../validation-factory";

const richError = (name: string) => `import { usePageError } from "_/use";

export const ErrorDetails = () => {
  const pageError = usePageError();
  if (!pageError) return null;
  const { kind, error, params, query } = pageError;
  const e = error;

  return (
    <div
      data-error="${name}"
      data-kind={kind}
      data-target={String(e.target ?? "")}
      data-route={String(e.route ?? "")}
      data-message={e.message ?? ""}
      data-errors={JSON.stringify(e.errors ?? [])}
      data-params={JSON.stringify(params ?? {})}
      data-query={JSON.stringify(query ?? {})}
    />
  );
};

<ErrorDetails />
`;

const testGroups = createTestGroups("mdx", {
  templateFactory: (name) => {
    if (name === "validation/before-loader") {
      return `import { HTTPError } from "@kosmojs/core/errors";

export const loader = ({ searchParams }) => {
  if (searchParams.filter !== "known") {
    throw new HTTPError([400, "loader should not run"]);
  }

  return null;
};

<div data-page="before-loader" />
`;
    }

    if (name === "validation/no-hooks") {
      return `<div data-page="no-hooks" />`;
    }

    return `import { useParams, useSearchParams } from "_/use";

export const ValidationData = () => {
  const params = useParams();
  const query = useSearchParams();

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
};

<ValidationData />
`;
  },
  errorTemplateFactory: (name) =>
    ["props", "before-loader"].includes(name)
      ? richError(name)
      : `<div data-error="${name}" />`,
  layoutTemplateFactory: (name) => {
    if (name === "validation/layout") {
      return `<div data-layout="layout">{props.children}</div>`;
    }

    return undefined;
  },
  extension: "mdx",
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
