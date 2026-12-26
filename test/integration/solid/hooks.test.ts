import { describe, test } from "vitest";

import { createHooksTests } from "../hooks-factory";

describe("hooks", async ({ afterAll }) => {
  const { tests, teardown } = await createHooksTests("solid", {
    template: ({ route }) => `
      import { useParams, useSearchParams } from "_/use";

      export default function Page() {
        const [params, setParams] = useParams<"${route}">();
        const [query, setQuery] = useSearchParams<"${route}">();

        const setParam = () => setParams({ id: 2 });
        const setParamQuery = () =>
          setParams({ id: 3 }, { query: { page: 7 } });
        const setParamReplace = () =>
          setParams({ id: 4 }, { replace: true });
        const setQueryPage = () => setQuery({ page: 3 });
        const clearQuery = () =>
          setQuery({ active: undefined, extra: "" });
        const setQueryReplace = () =>
          setQuery({ page: 4 }, { replace: true });

        return (
          <div>
            <div
              data-testid="getter"
              data-id={String(params.id)}
              data-id-type={typeof params.id}
              data-page={String(query.page)}
              data-page-type={typeof query.page}
              data-active={String(query.active)}
              data-active-type={typeof query.active}
              data-extra={String(query.extra)}
            >
              getter
            </div>
            <button data-testid="set-params" onClick={setParam}>
              set params
            </button>
            <button data-testid="set-params-query" onClick={setParamQuery}>
              set params query
            </button>
            <button data-testid="set-params-replace" onClick={setParamReplace}>
              set params replace
            </button>
            <button data-testid="set-query" onClick={setQueryPage}>
              set query
            </button>
            <button data-testid="clear-query" onClick={clearQuery}>
              clear query
            </button>
            <button data-testid="set-query-replace" onClick={setQueryReplace}>
              set query replace
            </button>
          </div>
        );
      }
    `,
  });

  afterAll(teardown);

  for (const [name, runner] of tests) {
    test(name, runner);
  }
});
