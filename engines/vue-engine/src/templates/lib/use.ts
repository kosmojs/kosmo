import { coercePageData } from "kosmojs/pages";
import { inject } from "vue";
import { useRoute } from "vue-router";

import { usePageSchema } from "./PageSchema";
import { LoaderStateKey } from "./router";

import type {
  LoaderDataMap,
  ParamsMap,
  QueryMap,
} from "{{ createImport 'libPages' 'types' }}";

/**
 * The current route's loader data, from the loader in its `index.ts`.
 * Page-only: layouts and error pages have no route loader data.
 * */
export const useLoaderData = <
  T extends keyof LoaderDataMap = keyof LoaderDataMap,
>(): LoaderDataMap[T] => {
  const state = inject(LoaderStateKey);
  if (!state) {
    throw new Error("useLoaderData must be used inside a route component");
  }
  const route = useRoute();
  const data = state.loaderData[route.name as string];
  return (data === null ? undefined : data) as LoaderDataMap[T];
};

const usePageValues = () => {
  const page = usePageSchema();
  const route = useRoute();

  if (!page) {
    // a layout has no page schema, so the hooks expose the router's raw values
    return {
      params: route.params as Record<string, unknown>,
      query: route.query as Record<string, unknown>,
    };
  }

  /**
   * Coercion is pure and cannot throw: the router guard already validated these values.
   * */
  return coercePageData(page.schema, {
    params: { ...route.params },
    query: { ...route.query },
  });
};

/**
 * The current route's params, coerced with the page's `index.ts` contract.
 * Values are already validated by the router's loader guard.
 * In a layout there is no page schema, so this returns raw router values.
 * */
export const useParams = <
  T extends keyof ParamsMap = keyof ParamsMap,
>(): ParamsMap[T] => {
  return usePageValues().params as ParamsMap[T];
};

/**
 * The current route's search params, coerced with the page's `index.ts` contract.
 * Values are already validated by the router's loader guard.
 * In a layout there is no page schema, so this returns raw router values.
 * */
export const useSearchParams = <
  T extends keyof QueryMap = keyof QueryMap,
>(): QueryMap[T] => {
  return usePageValues().query as QueryMap[T];
};
