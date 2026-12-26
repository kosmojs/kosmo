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
import { useContext } from "preact/hooks";

import { PageErrorContext, PageSchemaContext, RouterContext } from "./base";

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
 * Hooks read the route context on every render.
 * A client-side navigation re-renders the layouts it keeps mounted,
 * so they always see the current route; the page is mounted anew.
 * */
export function useRoute() {
  return structuredClone(useContext(RouterContext));
}

/**
 * The error that made the nearest `error.mdx` render, if any.
 * */
export function usePageError() {
  return useContext(PageErrorContext);
}

const usePageValues = () => {
  const route = useRoute();

  const schema = useContext<PageValidationSchemas | undefined>(
    PageSchemaContext,
  );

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

export function useParams<T extends keyof ParamsMap = keyof ParamsMap>(): [
  ParamsMap[T],
  SetParams<ParamsMap[T]>,
] {
  const route = useRoute();
  const values = usePageValues();

  const setParams: SetParams<ParamsMap[T]> = (
    next,
    opt?: NavigationOptions,
  ) => {
    const routeData = pageRouteMap[route.name as keyof typeof pageRouteMap];

    if (!routeData) {
      return;
    }

    const params = {
      ...values.params,
      ...next,
    };

    const query = opt?.query ?? route.searchParams;

    const href = [
      routeData.createPath(params, query),
      window.location.hash,
    ].join("");

    void navigateHref(href, { replace: opt?.replace });
  };

  return [values.params as ParamsMap[T], setParams];
}

type SameLengthTuple<T extends readonly unknown[], U> = { [K in keyof T]: U };

export function useParamsEntries<
  T extends keyof ParamsMap = keyof ParamsMap,
>(): [
  ParamsMap[T],
  SameLengthTuple<ReadonlyArray<keyof ParamsMap[T]>, unknown>,
] {
  return useRoute().paramsEntries as never;
}

export function useSearchParams<T extends keyof QueryMap = keyof QueryMap>(): [
  QueryMap[T],
  SetSearchParams<QueryMap[T]>,
] {
  const route = useRoute();
  const values = usePageValues();

  const setSearchParams: SetSearchParams<QueryMap[T]> = (next, opt) => {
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

  return [values.query as QueryMap[T], setSearchParams];
}

/**
 * Reads the current page's loader data from the loader defined in its `index.ts`.
 * Page-only: layouts and error pages have no route loader data.
 * */
export const useLoaderData = <
  T extends keyof LoaderDataMap = keyof LoaderDataMap,
>(): LoaderDataMap[T] => {
  const route = useRoute();
  return route.loaderData?.[route.name] as LoaderDataMap[T];
};

/**
 * Reads the current route's frontmatter.
 * */
export const useFrontmatter = <
  T extends Record<string, unknown> = Record<string, unknown>,
>(): T => {
  return useRoute().frontmatter as T;
};

/**
 * Returns a function that navigates to a route by the same typed tuple `<Link to>` takes.
 * Call the hook during render; the returned function can be called anywhere -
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
