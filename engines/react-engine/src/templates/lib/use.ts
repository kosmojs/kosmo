import { parseSearchParams } from "kosmojs";
import { coercePageData } from "kosmojs/pages";
import {
  useLocation,
  useLoaderData as useRouterLoaderData,
  useParams as useRouterParams,
} from "react-router";

import { usePageSchema } from "./PageSchema";

import { pageRouteMap } from "{{ createImport 'libCore' }}";
import type {
  LoaderDataMap,
  ParamsMap,
  QueryMap,
} from "{{ createImport 'libPages' 'types' }}";

/**
 * React Router exposes a splat as `params["*"]`;
 * the route contract names the segment (`path`, `articlePath`, ...).
 * Rename it before coercion so the generated schema sees the declared property.
 * */
export const normalizeParams = (
  name: string | undefined,
  params: Record<string, unknown>,
): Record<string, unknown> => {
  return "*" in params
    ? Object.fromEntries(
        Object.entries(params).map(([key, value], i) => {
          const param = name
            ? pageRouteMap[name as keyof typeof pageRouteMap]?.params?.[i]
            : undefined;
          return [
            key === "*" //
              ? param?.kind === "splat"
                ? param.name
                : key
              : key,
            value,
          ];
        }),
      )
    : params;
};

const usePageValues = () => {
  const page = usePageSchema();
  const params = useRouterParams();
  const location = useLocation();

  if (!page) {
    // a layout has no page schema, so the hooks expose the router's raw values
    return {
      params,
      query: parseSearchParams(location.search),
    };
  }

  /**
   * Coercion is pure and cannot throw: the page loader already validated these values.
   * It runs per render; there is no derived-value cache to keep in sync.
   * */
  return coercePageData(page.schema, {
    params: normalizeParams(page.name, { ...params }),
    query: parseSearchParams(location.search),
  });
};

/**
 * The current route's loader data, from the loader in its `index.ts`.
 * Page-only: layouts and error pages have no route loader data.
 * */
export const useLoaderData = <
  T extends keyof LoaderDataMap = keyof LoaderDataMap,
>(): LoaderDataMap[T] => {
  const data = useRouterLoaderData();
  return (data === null ? undefined : data) as LoaderDataMap[T];
};

/**
 * The current route's params, coerced with the page's `index.ts` contract.
 * Values are already validated by the page loader.
 * In a layout there is no page schema, so this returns raw router values.
 * */
export const useParams = <
  T extends keyof ParamsMap = keyof ParamsMap,
>(): ParamsMap[T] => {
  return usePageValues().params as ParamsMap[T];
};

/**
 * The current route's search params, coerced with the page's `index.ts` contract.
 * Values are already validated by the page loader.
 * In a layout there is no page schema, so this returns raw router values.
 * */
export const useSearchParams = <
  T extends keyof QueryMap = keyof QueryMap,
>(): QueryMap[T] => {
  return usePageValues().query as QueryMap[T];
};
