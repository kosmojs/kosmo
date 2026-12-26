import { describe, test } from "vitest";

import { createHooksTests } from "../hooks-factory";

describe("hooks", async ({ afterAll }) => {
  const { tests, teardown } = await createHooksTests("solid", {
    template: ({ route }) => `
      import {
        useNavigate,
        useParams,
        useParamsEntries,
        useRoute,
        useSearchParams,
      } from "_/use";

      export default function Page() {
        const [params, setParams] = useParams<"${route}">();
        const [query, setQuery] = useSearchParams<"${route}">();
        const route = useRoute();
        const [entryKeys, entryValues] = useParamsEntries<"${route}">();
        const navigate = useNavigate();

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
        const navigateRoute = () =>
          navigate(["hooks/archive/[id]", 9], { query: { page: 5 } });
        const navigateReplace = () =>
          navigate(["hooks/[id]", 6], { replace: true });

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
            <button data-testid="navigate-route" onClick={navigateRoute}>
              navigate route
            </button>
            <button data-testid="navigate-replace" onClick={navigateReplace}>
              navigate replace
            </button>
            <div
              data-testid="route"
              data-name={route.name}
              data-id={String(route.params.id)}
              data-id-type={typeof route.params.id}
              data-page={String(route.searchParams.page)}
              data-active={String(route.searchParams.active)}
              data-extra={String(route.searchParams.extra)}
              data-route-keys={route.paramsEntries[0].join(",")}
              data-route-values={route.paramsEntries[1].map(String).join(",")}
              data-entry-keys={entryKeys.join(",")}
              data-entry-values={entryValues.map(String).join(",")}
            >
              route
            </div>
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
