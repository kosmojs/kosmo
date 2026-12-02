import { useRoute, useRouter } from "vue-router";

import { validatePage } from "@kosmojs/core";

import type { RouterWithLoaderData } from "./router";

import { validationSchemas } from "{{ createImport 'lib' 'pages:schemas' }}";
import type {
  ParamsMap,
  QueryMap,
} from "{{ createImport 'lib' 'pages:types' }}";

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

/**
 * The current route's params, validated and coerced with the page's `index.ts` contract.
 * The framework's own `useRoute().params` is still available for raw values.
 * */
export const useParams = <
  T extends keyof ParamsMap = keyof ParamsMap,
>(): ParamsMap[T] => {
  const route = useRoute();
  const name = route.name as string | undefined;

  return validatePage(name ? validationSchemas[name] : undefined, {
    params: route.params as Record<string, unknown>,
    query: route.query as Record<string, unknown>,
  }).params as ParamsMap[T];
};

/**
 * The current route's search params, validated and coerced with the page's `index.ts` contract.
 * */
export const useSearchParams = <
  T extends keyof QueryMap = keyof QueryMap,
>(): QueryMap[T] => {
  const route = useRoute();
  const name = route.name as string | undefined;

  return validatePage(name ? validationSchemas[name] : undefined, {
    params: route.params as Record<string, unknown>,
    query: route.query as Record<string, unknown>,
  }).query as QueryMap[T];
};
