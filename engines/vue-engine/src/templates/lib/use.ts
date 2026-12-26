import { parseSearchParams, stringifySearchParams } from "kosmojs";
import {
  coercePageData,
  mergeSearchParams,
  type Navigate,
  type NavigationOptions,
  type SetParams,
  type SetSearchParams,
} from "kosmojs/pages";
import { inject } from "vue";
import { useRoute, useRouter } from "vue-router";

import { usePageSchema } from "./PageSchema";
import { LoaderStateKey } from "./router";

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
 * The current route's loader data, from the loader in its `index.ts`.
 * Page-only: layouts and error pages have no route loader data.
 * */
export const useLoaderData = <
  T extends keyof LoaderDataMap = keyof LoaderDataMap,
>(): LoaderDataMap[T] => {
  const state = inject(LoaderStateKey);
  if (!state) {
    throw new Error("useLoaderData must be used inside a route component");
  }
  const route = useRoute();
  const data = state.loaderData[route.name as string];
  return (data === null ? undefined : data) as LoaderDataMap[T];
};

const usePageValues = () => {
  const page = usePageSchema();
  const route = useRoute();

  const meta = route.matched.at(-1)?.meta as { name?: unknown } | undefined;
  const routeName = (page?.name ?? meta?.name) as string | undefined;

  if (!page) {
    // a layout has no page schema, so the hooks expose the router's raw values
    return {
      params: route.params as Record<string, unknown>,
      query: route.query as Record<string, unknown>,
      routeName,
    };
  }

  /**
   * Coercion is pure and cannot throw: the router guard already validated these values.
   * */
  return {
    ...coercePageData(page.schema, {
      params: { ...route.params },
      query: { ...route.query },
    }),
    routeName,
  };
};

/**
 * The current route's params, coerced with the page's `index.ts` contract,
 * and a setter that navigates to the same route with updated params.
 * Values are already validated by the router's loader guard.
 * In a layout there is no page schema, so the getter returns raw router values.
 * */
export const useParams = <T extends keyof ParamsMap = keyof ParamsMap>(): [
  ParamsMap[T],
  SetParams<ParamsMap[T]>,
] => {
  const values = usePageValues();
  const route = useRoute();
  const router = useRouter();

  const setParams: SetParams<ParamsMap[T]> = (
    next,
    opt?: NavigationOptions,
  ) => {
    const name = values.routeName;

    const routeData = name
      ? pageRouteMap[name as keyof typeof pageRouteMap]
      : undefined;

    if (!routeData) {
      return;
    }

    const params = {
      ...values.params,
      ...next,
    };

    const query = opt?.query ?? parseSearchParams(route.fullPath);

    const href = [
      routeData.createPath(params, query, { prefix: false }),
      route.hash,
    ].join("");

    if (opt?.replace) {
      void router.replace(href);
    } else {
      void router.push(href);
    }
  };

  return [values.params as ParamsMap[T], setParams];
};

/**
 * The current route's search params, coerced with the page's `index.ts` contract,
 * and a setter that navigates to the same route with updated query params.
 * Values are already validated by the router's loader guard.
 * In a layout there is no page schema, so the getter returns raw router values.
 * */
export const useSearchParams = <T extends keyof QueryMap = keyof QueryMap>(): [
  QueryMap[T],
  SetSearchParams<QueryMap[T]>,
] => {
  const values = usePageValues();
  const route = useRoute();
  const router = useRouter();

  const setSearchParams: SetSearchParams<QueryMap[T]> = (next, opt) => {
    const query = mergeSearchParams(
      parseSearchParams(route.fullPath),
      next as Record<string, unknown>,
    );

    const search = stringifySearchParams(query);

    const href = [
      route.path,
      search ? `?${search}` : "",
      route.hash || "",
    ].join("");

    if (opt?.replace) {
      void router.replace(href);
    } else {
      void router.push(href);
    }
  };

  return [values.query as QueryMap[T], setSearchParams];
};

/**
 * Returns a function that navigates to a route by the same typed tuple `<Link to>` takes.
 * Call the hook during setup; the returned function can be called anywhere -
 * an event handler, an effect, after an await.
 * */
export const useNavigate = (): Navigate<NavigationTarget> => {
  const router = useRouter();

  return async (to, opt) => {
    const [key, ...params] = to;

    const href = pageRouteMap[key]?.path(params as never, opt?.query, {
      prefix: false,
    });

    if (href === undefined) {
      return Promise.reject(new Error(`Unknown route: ${key}`));
    }

    const navigation = opt?.replace ? router.replace(href) : router.push(href);

    return navigation.then(() => {});
  };
};
