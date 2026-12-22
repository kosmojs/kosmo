import type { PageValidationSchemas } from "kosmojs";
import { coercePageData, navigateHref } from "kosmojs/pages";
import { useContext } from "preact/hooks";

import { PageErrorContext, PageSchemaContext, RouterContext } from "./base";

import { type LinkProps, pageRouteMap } from "{{ createImport 'libCore' }}";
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

export function useParams<
  T extends keyof ParamsMap = keyof ParamsMap,
>(): ParamsMap[T] {
  return usePageValues().params as ParamsMap[T];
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

export function useSearchParams<
  T extends keyof QueryMap = keyof QueryMap,
>(): QueryMap[T] {
  return usePageValues().query as QueryMap[T];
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
 * Navigate to a route by the same typed tuple `<Link to>` takes.
 * Unlike the hooks, callable anywhere - an event handler, an effect, after an await.
 *
 * Settles once the destination is rendered;
 * a navigation superseded by a newer one settles quietly.
 * */
export const navigate = (
  to: LinkProps,
  opt?: { query?: Record<string | number, unknown>; replace?: boolean },
): Promise<void> => {
  const [key, ...params] = to;
  const href = pageRouteMap[key]?.path(params as never, opt?.query);
  if (href === undefined) {
    return Promise.reject(new Error(`Unknown route: ${key}`));
  }
  return navigateHref(href, { replace: opt?.replace });
};
