import { useLocation, useParams as useRouterParams } from "@solidjs/router";
import { parseSearchParams } from "kosmojs";
import { coercePageData } from "kosmojs/pages";
import { type Accessor, createMemo, useContext } from "solid-js";

import { LoaderDataContext, usePageSchema } from "./base";

import type {
  LoaderDataMap,
  ParamsMap,
  QueryMap,
} from "{{ createImport 'libPages' 'types' }}";

const live = <T extends object>(read: () => T): T => {
  return new Proxy({} as T, {
    get: (_, key) => Reflect.get(read(), key),
    has: (_, key) => Reflect.has(read(), key),
    ownKeys: () => Reflect.ownKeys(read()),
    getOwnPropertyDescriptor: (_, key) => {
      const descriptor = Reflect.getOwnPropertyDescriptor(read(), key);
      return descriptor ? { ...descriptor, configurable: true } : undefined;
    },
    set: () => false,
    deleteProperty: () => false,
    defineProperty: () => false,
  });
};

const usePageValues = () => {
  const params = useRouterParams();
  const location = useLocation();
  const schema = usePageSchema();

  /**
   * Coercion is pure and cannot throw: the page loader already validated these values.
   * Computing it in the memo keeps the proxy reactive to params,
   * query and schema changes without a manual snapshot cache.
   * */
  return createMemo<ReturnType<typeof coercePageData>>(() => {
    return coercePageData(schema ?? undefined, {
      params: { ...params },
      query: parseSearchParams(location.search),
    });
  });
};

export const useLoaderData = <
  T extends keyof LoaderDataMap = keyof LoaderDataMap,
>(): Accessor<LoaderDataMap[T] | undefined> => {
  const data = useContext(LoaderDataContext);
  if (!data) {
    throw new Error("useLoaderData must be used inside a route component");
  }
  return data as Accessor<LoaderDataMap[T] | undefined>;
};

/**
 * The current route's params, coerced with the page's `index.ts` contract.
 * Values are already validated by the page loader.
 * In a layout there is no page schema, so this returns raw router values.
 * */
export const useParams = <
  T extends keyof ParamsMap = keyof ParamsMap,
>(): ParamsMap[T] => {
  const values = usePageValues();
  return live(() => values().params) as ParamsMap[T];
};

/**
 * The current route's search params, coerced with the page's `index.ts` contract.
 * Values are already validated by the page loader.
 * In a layout there is no page schema, so this returns raw router values.
 * */
export const useSearchParams = <
  T extends keyof QueryMap = keyof QueryMap,
>(): QueryMap[T] => {
  const values = usePageValues();
  return live(() => values().query) as QueryMap[T];
};
