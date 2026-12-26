import { parseSearchParams, stringifySearchParams } from "kosmojs";
import {
  coercePageData,
  mergeSearchParams,
  type Navigate,
  type NavigationOptions,
  type SetParams,
  type SetSearchParams,
} from "kosmojs/pages";
import {
  useLocation,
  useMatches,
  useLoaderData as useRouterLoaderData,
  useNavigate as useRouterNavigate,
  useParams as useRouterParams,
} from "react-router";

import type { Route } from "./base";
import { usePageSchema } from "./PageSchema";

import {
  type NavigationTarget,
  pageRouteMap,
} from "{{ createImport 'libCore' }}";
import type {
  LoaderDataMap,
  ParamsMap,
  QueryMap,
  StaticParamsMap,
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

  const handle = useMatches().at(-1)?.handle as { name?: unknown } | undefined;
  const routeName = (page?.name ?? handle?.name) as string | undefined;

  if (!page) {
    // a layout has no page schema, so the hooks expose the router's raw values
    return {
      params,
      query: parseSearchParams(location.search),
      routeName,
      location,
    };
  }

  /**
   * Coercion is pure and cannot throw: the page loader already validated these values.
   * It runs per render; there is no derived-value cache to keep in sync.
   * */
  return {
    ...coercePageData(page.schema, {
      params: normalizeParams(page.name, { ...params }),
      query: parseSearchParams(location.search),
    }),
    routeName,
    location,
  };
};

/**
 * The current route's raw context: name, params, paramsEntries, searchParams and loaderData.
 * */
export const useRoute = (): Route => {
  const page = usePageSchema();
  const params = useRouterParams();
  const location = useLocation();
  const match = useMatches().at(-1);

  const handle = match?.handle as { name?: unknown } | undefined;
  const name = (page?.name ?? handle?.name ?? "NotFound") as string;
  const routeData = pageRouteMap[name as keyof typeof pageRouteMap];
  const normalizedParams = normalizeParams(name, { ...params });

  const paramsEntries: [keys: Array<string>, values: Array<unknown>] = routeData
    ? routeData.createParamsEntries(normalizedParams)
    : [Object.keys(normalizedParams), Object.values(normalizedParams)];

  return {
    name,
    params: normalizedParams as Route["params"],
    paramsEntries,
    searchParams: parseSearchParams(location.search),
    loaderData: match
      ? { [name]: match.loaderData === null ? undefined : match.loaderData }
      : {},
  };
};

export const useParamsEntries = <
  T extends keyof ParamsMap = keyof ParamsMap,
>(): [Array<keyof ParamsMap[T]>, StaticParamsMap[T]] => {
  return useRoute().paramsEntries as never;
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
 * The current route's params, coerced with the page's `index.ts` contract,
 * and a setter that navigates to the same route with updated params.
 * Values are already validated by the page loader.
 * In a layout there is no page schema, so the getter returns raw router values.
 * */
export const useParams = <T extends keyof ParamsMap = keyof ParamsMap>(): [
  ParamsMap[T],
  SetParams<ParamsMap[T]>,
] => {
  const values = usePageValues();
  const navigate = useRouterNavigate();

  const setParams: SetParams<ParamsMap[T]> = (
    next,
    opt?: NavigationOptions,
  ) => {
    const route = values.routeName
      ? pageRouteMap[values.routeName as keyof typeof pageRouteMap]
      : undefined;

    if (!route) {
      return;
    }

    const params = normalizeParams(values.routeName, {
      ...values.params,
      ...next,
    });

    const query = opt?.query ?? parseSearchParams(values.location.search);

    const href = [
      route.createPath(params, query, { prefix: false }),
      values.location.hash,
    ].join("");

    void navigate(
      href,
      opt?.replace === undefined ? undefined : { replace: opt.replace },
    );
  };

  return [values.params as ParamsMap[T], setParams];
};

/**
 * The current route's search params, coerced with the page's `index.ts` contract,
 * and a setter that navigates to the same route with updated query params.
 * Values are already validated by the page loader.
 * In a layout there is no page schema, so the getter returns raw router values.
 * */
export const useSearchParams = <T extends keyof QueryMap = keyof QueryMap>(): [
  QueryMap[T],
  SetSearchParams<QueryMap[T]>,
] => {
  const values = usePageValues();
  const navigate = useRouterNavigate();

  const setSearchParams: SetSearchParams<QueryMap[T]> = (next, opt) => {
    const query = mergeSearchParams(
      parseSearchParams(values.location.search),
      next as Record<string, unknown>,
    );

    const search = stringifySearchParams(query);

    const href = [
      values.location.pathname,
      search ? `?${search}` : "",
      values.location.hash,
    ].join("");

    void navigate(
      href,
      opt?.replace === undefined ? undefined : { replace: opt.replace },
    );
  };

  return [values.query as QueryMap[T], setSearchParams];
};

/**
 * Returns a function that navigates to a route by the same typed tuple `<Link to>` takes.
 * Call the hook during render; the returned function can be called anywhere -
 * an event handler, an effect, after an await.
 * */
export const useNavigate = (): Navigate<NavigationTarget> => {
  const navigate = useRouterNavigate();

  return (to, opt) => {
    const [key, ...params] = to;
    const href = pageRouteMap[key]?.path(params as never, opt?.query, {
      prefix: false,
    });

    if (href === undefined) {
      return Promise.reject(new Error(`Unknown route: ${key}`));
    }

    return navigate(
      href,
      opt?.replace === undefined ? undefined : { replace: opt.replace },
    );
  };
};
