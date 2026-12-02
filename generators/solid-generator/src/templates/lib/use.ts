import {
  useCurrentMatches,
  useLocation,
  useParams as useRouterParams,
} from "@solidjs/router";
import { createMemo } from "solid-js";

import { parseSearchParams, validatePage } from "@kosmojs/core";

import { validationSchemas } from "{{ createImport 'lib' 'pages:schemas' }}";
import type {
  ParamsMap,
  QueryMap,
} from "{{ createImport 'lib' 'pages:types' }}";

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

type PageSnapshot = {
  name: string | undefined;
  params: Record<string, unknown>;
  query: Record<string, unknown>;
};

const usePageValues = () => {
  const matches = useCurrentMatches();
  const params = useRouterParams();
  const location = useLocation();

  /**
   * Snapshot the reactive router inputs, but keep validation out of the memo.
   * A throw inside a memo is handled by Solid's scheduler rather than the
   * route boundary, so validation stays lazy: it runs on the first read
   * during render, where the boundary can catch it. The memo still
   * invalidates the snapshot on params/query changes, so the proxy stays
   * reactive across same-route navigation.
   * */
  const snapshot = createMemo<PageSnapshot>(() => ({
    name: matches().at(-1)?.route.info?.name as string | undefined,
    params: { ...params },
    query: parseSearchParams(location.search),
  }));

  let lastSnapshot: PageSnapshot | undefined;
  let lastValues: ReturnType<typeof validatePage> | undefined;

  return () => {
    const current = snapshot();

    if (current === lastSnapshot && lastValues) {
      return lastValues;
    }

    const values = validatePage(
      current.name ? validationSchemas[current.name] : undefined,
      { params: current.params, query: current.query },
    );

    lastSnapshot = current;
    lastValues = values;

    return values;
  };
};

/**
 * The current route's params, validated and coerced with the page's `index.ts` contract.
 * */
export const useParams = <
  T extends keyof ParamsMap = keyof ParamsMap,
>(): ParamsMap[T] => {
  const values = usePageValues();
  return live(() => values().params) as ParamsMap[T];
};

/**
 * The current route's search params, validated and coerced with the page's `index.ts` contract.
 * */
export const useSearchParams = <
  T extends keyof QueryMap = keyof QueryMap,
>(): QueryMap[T] => {
  const values = usePageValues();
  return live(() => values().query) as QueryMap[T];
};
