import { type PageValidationSchemas, stringifySearchParams } from "kosmojs";
import {
  coercePageData,
  mergeSearchParams,
  type Navigate,
  type NavigationOptions,
  navigateHref,
  type SetParams,
  type SetSearchParams,
} from "kosmojs/pages";
import { getContext } from "svelte";

import { getRouteContext, PAGE_SCHEMA_KEY, type Route } from "./base";

import {
  type NavigationTarget,
  pageRouteMap,
} from "{{ createImport 'libCore' }}";
import type {
  LoaderDataMap,
  ParamsMap,
  QueryMap,
} from "{{ createImport 'libPages' 'types' }}";

/**
 * A read-only view whose every read goes through `read()`,
 * so it follows the route across client-side navigations and,
 * read in markup or `$derived`, re-renders when the route changes.
 * */
const live = <T extends object>(read: () => T): T => {
  return new Proxy({} as T, {
    get: (_, key) => Reflect.get(read(), key),
    has: (_, key) => Reflect.has(read(), key),
    ownKeys: () => Reflect.ownKeys(read()),
    getOwnPropertyDescriptor(_, key) {
      const descriptor = Reflect.getOwnPropertyDescriptor(read(), key);
      // the empty target holds none of these keys,
      // and a proxy may only report a missing key as configurable
      return descriptor ? { ...descriptor, configurable: true } : undefined;
    },
    set: () => false,
    deleteProperty: () => false,
    defineProperty: () => false,
  });
};

/**
 * These read Svelte context, so - like every getContext() call -
 * they are only valid during component initialisation:
 * at the top level of a `<script>`, never inside an event handler
 * or a callback that runs later.
 *
 * `useRoute` and the getter in the `useParams`/`useSearchParams` tuple return live views:
 * a page is mounted anew on every navigation, but a layout stays mounted,
 * and reads through these views pick up the new route.
 * Destructuring the values at init takes a snapshot -
 * fine in a page, stale in a layout once the user navigates.
 * */
export function useRoute(): Route {
  const read = getRouteContext();
  return live(() => read());
}

const usePageValues = () => {
  const read = getRouteContext();
  const readSchema = getContext<
    (() => PageValidationSchemas | undefined) | undefined
  >(PAGE_SCHEMA_KEY);

  return () => {
    const route = read();
    const schema = readSchema?.();

    if (!schema) {
      // a layout has no page schema, so the hooks expose the router's raw values
      return {
        params: route.params,
        query: route.searchParams,
      };
    }

    /**
     * Coercion is pure and cannot throw: the router already validated these values.
     * */
    return coercePageData(schema, {
      params: route.params,
      query: route.searchParams,
    });
  };
};

export function useParams<T extends keyof ParamsMap = keyof ParamsMap>(): [
  ParamsMap[T],
  SetParams<ParamsMap[T]>,
] {
  const read = getRouteContext();
  const values = usePageValues();

  const setParams: SetParams<ParamsMap[T]> = (
    next,
    opt?: NavigationOptions,
  ) => {
    const route = pageRouteMap[read().name as keyof typeof pageRouteMap];

    if (!route) {
      return;
    }

    const params = {
      ...values().params,
      ...next,
    };

    const query = opt?.query ?? read().searchParams;

    const href = [
      //
      route.createPath(params, query),
      window.location.hash,
    ].join("");

    void navigateHref(href, { replace: opt?.replace });
  };

  return [live(() => values().params) as ParamsMap[T], setParams];
}

type SameLengthTuple<T extends readonly unknown[], U> = { [K in keyof T]: U };

/**
 * A snapshot taken at init - read it in a page,
 * or through `useRoute().paramsEntries` in a layout.
 * */
export function useParamsEntries<
  T extends keyof ParamsMap = keyof ParamsMap,
>(): [
  ParamsMap[T],
  SameLengthTuple<ReadonlyArray<keyof ParamsMap[T]>, unknown>,
] {
  const read = getRouteContext();
  return read().paramsEntries as never;
}

export function useSearchParams<T extends keyof QueryMap = keyof QueryMap>(): [
  QueryMap[T],
  SetSearchParams<QueryMap[T]>,
] {
  const read = getRouteContext();
  const values = usePageValues();

  const setSearchParams: SetSearchParams<QueryMap[T]> = (next, opt) => {
    const route = read();

    const query = mergeSearchParams(
      route.searchParams,
      next as Record<string, unknown>,
    );

    const search = stringifySearchParams(query);

    const href = [
      window.location.pathname,
      search ? `?${search}` : "",
      window.location.hash,
    ].join("");

    void navigateHref(href, { replace: opt?.replace });
  };

  return [live(() => values().query) as QueryMap[T], setSearchParams];
}

/**
 * Reads the current page's loader data from the loader defined in its `index.ts`.
 * Page-only: layouts and error pages have no route loader data.
 * */
export const useLoaderData = <
  T extends keyof LoaderDataMap = keyof LoaderDataMap,
>(): LoaderDataMap[T] => {
  const route = getRouteContext()();
  return route.loaderData?.[route.name] as LoaderDataMap[T];
};

/**
 * Returns a function that navigates to a route by the same typed tuple `<Link to>` takes.
 * Call the hook during component initialisation; the returned function can be called anywhere -
 * an event handler, an effect, after an await.
 *
 * Settles once the destination is rendered;
 * a navigation superseded by a newer one settles quietly.
 * */
export function useNavigate(): Navigate<NavigationTarget> {
  return (to, opt) => {
    const [key, ...params] = to;
    const href = pageRouteMap[key]?.path(params as never, opt?.query);
    if (href === undefined) {
      return Promise.reject(new Error(`Unknown route: ${key}`));
    }
    return navigateHref(href, { replace: opt?.replace });
  };
}
