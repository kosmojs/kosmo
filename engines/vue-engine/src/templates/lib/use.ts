import { useRoute, useRouter } from "vue-router";

import { coercePageData } from "./base";
import { usePageSchema } from "./PageSchema";
import type { RouterWithLoaderData } from "./router";

import type {
  ParamsMap,
  QueryMap,
} from "{{ createImport 'libPages' 'types' }}";

/**
 * Reads loader data for the current page or one of its layouts.
 * Without a key, returns the page's own data.
 * For a layout, pass its path-qualified name (e.g. "dashboard/layout") -
 * a hook can't tell which layout it runs in.
 * */
export const useLoaderData = <T>(key?: string): T | undefined => {
  const router = useRouter() as RouterWithLoaderData;
  const route = useRoute();
  return router.__loaderData?.[key || (route.name as string)] as T;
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
