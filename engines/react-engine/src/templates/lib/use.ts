import {
  useLocation,
  useMatches,
  useParams as useRouterParams,
} from "react-router";

import { parseSearchParams, validatePage } from "./base";

import { validationSchemas } from "{{ createImport 'lib' 'pages:schemas' }}";
import type {
  ParamsMap,
  QueryMap,
} from "{{ createImport 'lib' 'pages:types' }}";
import { pageRouteMap } from "{{ createImport 'libCore' }}";

/**
 * React Router exposes a splat as `params["*"]`;
 * the route contract names the segment (`path`, `articlePath`, ...).
 * Rename it before validation so the generated schema sees the declared property.
 * */
export const normalizeParams = (
  name: string | undefined,
  params: Record<string, unknown>,
) => {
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
  const matches = useMatches();
  const params = useRouterParams();
  const location = useLocation();

  const name = matches.at(-1)?.id;

  return validatePage(name ? validationSchemas[name] : undefined, {
    params: normalizeParams(name, { ...params }),
    query: parseSearchParams(location.search),
  });
};

/**
 * The current route's params, validated and coerced with the page's `index.ts` contract.
 * The framework's own `useParams` is still available when raw router values are wanted.
 * */
export const useParams = <
  T extends keyof ParamsMap = keyof ParamsMap,
>(): ParamsMap[T] => {
  return usePageValues().params as ParamsMap[T];
};

/**
 * The current route's search params, validated and coerced with the page's `index.ts` contract.
 * */
export const useSearchParams = <
  T extends keyof QueryMap = keyof QueryMap,
>(): QueryMap[T] => {
  return usePageValues().query as QueryMap[T];
};
