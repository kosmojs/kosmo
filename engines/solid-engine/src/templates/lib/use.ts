import {
  useLocation,
  useRouteMatches,
  useNavigate as useRouterNavigate,
  useParams as useRouterParams,
} from "@solidjs/router";
import { parseSearchParams, stringifySearchParams } from "kosmojs";
import {
  coercePageData,
  mergeSearchParams,
  type Navigate,
  type NavigationOptions,
  type SetParams,
  type SetSearchParams,
} from "kosmojs/pages";
import { type Accessor, createMemo, untrack, useContext } from "solid-js";

import { LoaderDataContext, type Route, usePageSchema } from "./base";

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

type PageValues = ReturnType<typeof coercePageData> & {
  routeName: string | undefined;
};

const usePageValues = () => {
  const params = useRouterParams();
  const location = useLocation();
  const schema = usePageSchema();
  const matches = useRouteMatches();

  /**
   * Coercion is pure and cannot throw: the page loader already validated these values.
   * Computing it in the memo keeps the proxy reactive to params,
   * query and schema changes without a manual snapshot cache.
   * */
  return createMemo<PageValues>(() => {
    const name = matches().at(-1)?.route.info?.name;
    return {
      ...coercePageData(schema ?? undefined, {
        params: { ...params },
        query: parseSearchParams(location.search),
      }),
      routeName: typeof name === "string" ? name : undefined,
    };
  });
};

const useRouteValues = () => {
  const params = useRouterParams();
  const location = useLocation();
  const matches = useRouteMatches();
  const data = useContext(LoaderDataContext);

  return createMemo<Route>(() => {
    const match = matches().at(-1);
    const info = match?.route.info as { name?: unknown } | undefined;
    const name = typeof info?.name === "string" ? info.name : "NotFound";
    const routeData = pageRouteMap[name as keyof typeof pageRouteMap];
    const routeParams = { ...params };

    const paramsEntries: [keys: Array<string>, values: Array<unknown>] =
      routeData
        ? routeData.createParamsEntries(routeParams)
        : [Object.keys(routeParams), Object.values(routeParams)];

    return {
      name,
      params: routeParams as Route["params"],
      paramsEntries,
      searchParams: parseSearchParams(location.search),
      loaderData: data ? { [name]: data() } : {},
    };
  });
};

/**
 * The current route's raw context: name, params, paramsEntries, searchParams and loaderData.
 * */
export const useRoute = (): Route => {
  return live(useRouteValues());
};

/**
 * Returns `[keys, values]` - both in the order the route declares its parameters.
 * */
export const useParamsEntries = <
  T extends keyof ParamsMap = keyof ParamsMap,
>(): [Array<keyof ParamsMap[T]>, StaticParamsMap[T]] => {
  return untrack(() => useRoute().paramsEntries) as never;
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
  const location = useLocation();
  const navigate = useRouterNavigate();

  const setParams: SetParams<ParamsMap[T]> = (
    next,
    opt?: NavigationOptions,
  ) => {
    const name = values().routeName;

    const route = name
      ? pageRouteMap[name as keyof typeof pageRouteMap]
      : undefined;

    if (!route) {
      return;
    }

    const params = {
      ...values().params,
      ...next,
    };

    const query = opt?.query ?? parseSearchParams(location.search);

    const href = [route.createPath(params, query), location.hash].join("");

    navigate(href, {
      ...(opt?.replace === undefined ? {} : { replace: opt.replace }),
      resolve: false,
    });
  };

  return [live(() => values().params) as ParamsMap[T], setParams];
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
  const location = useLocation();
  const navigate = useRouterNavigate();

  const setSearchParams: SetSearchParams<QueryMap[T]> = (next, opt) => {
    const query = mergeSearchParams(
      parseSearchParams(location.search),
      next as Record<string, unknown>,
    );

    const search = stringifySearchParams(query);

    const href = [
      location.pathname,
      search ? `?${search}` : "",
      location.hash,
    ].join("");

    navigate(href, {
      ...(opt?.replace === undefined ? {} : { replace: opt.replace }),
      resolve: false,
      scroll: false,
    });
  };

  return [live(() => values().query) as QueryMap[T], setSearchParams];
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
    const href = pageRouteMap[key]?.path(params as never, opt?.query);

    if (href === undefined) {
      return Promise.reject(new Error(`Unknown route: ${key}`));
    }

    navigate(href, {
      ...(opt?.replace === undefined ? {} : { replace: opt.replace }),
      resolve: false,
    });

    return;
  };
};
