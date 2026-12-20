import { reportRouteError } from "virtual:kosmo/ssr-errors";
import {
  isOperationalError,
  type MaybeLoader,
  type PageAssets,
  type PageValidationSchemas,
  type RouterFactoryReturn,
} from "kosmojs";
import {
  createRouterFactory,
  getRedirectResponse,
  maybeRedirect,
  resolveModule,
  validatePage,
} from "kosmojs/pages";
import {
  type App,
  type Component,
  createApp,
  createSSRApp,
  type InjectionKey,
  type Plugin,
} from "vue";
import {
  createMemoryHistory,
  createRouter,
  createWebHistory,
  type RouteRecordRaw,
  type Router,
} from "vue-router";

import { base } from "{{ createImport 'libCore' }}";
import { errorPages } from "{{ createImport 'libPages' 'errors' }}";

export type LoaderState = {
  loaderData: Record<string, unknown>;
  pageError: Record<string, unknown>;
  pageSchemas: Record<string, PageValidationSchemas | undefined>;
};

export const LoaderStateKey: InjectionKey<LoaderState> = Symbol(
  // unique per module
  "kosmo-loader-state",
);

const createLoaderState = (): LoaderState => {
  return { loaderData: {}, pageError: {}, pageSchemas: {} };
};

const runLoader = async (key: string, fetcher: () => unknown) => {
  if (typeof window === "undefined" || !window.__KOSMO_HYDRATION_DATA__) {
    return fetcher();
  }
  return key in window.__KOSMO_HYDRATION_DATA__
    ? window.__KOSMO_HYDRATION_DATA__[key]
    : fetcher();
};

/**
 * Installs a beforeResolve guard that validates each matched page's contract,
 * then runs its page loader before navigation commits,
 * so a rejected page never fetches and components read data synchronously at render -
 * no onServerPrefetch, no Suspense.
 *
 * A layout can wrap multiple pages with different contracts, so it has none of its own:
 * only page routes carry an `assetsLoader` - layouts are UI-only.
 * */
const installLoaderGuard = (router: Router, state: LoaderState) => {
  router.beforeResolve(async (to) => {
    const data: LoaderState["loaderData"] = {};
    const schemas: LoaderState["pageSchemas"] = {};

    state.pageError = {};

    for (const { name, meta } of to.matched) {
      if (!name || typeof name !== "string" || !meta) {
        continue;
      }

      const assetsSource = meta.assetsLoader as
        | MaybeLoader<PageAssets>
        | undefined;

      if (!assetsSource) {
        continue;
      }

      const key = (meta.errorKey as string | undefined) ?? name;

      try {
        /**
         * Validate the page contract before its loader runs:
         * a page with invalid params or query must not fetch data for it,
         * and its failure must be the `ValidationError`,
         * not the `FetchError` of a request the loader should never have made.
         * */
        const assets = await resolveModule(assetsSource);
        const schema = assets.validationSchemas;
        const paramsInput = { ...to.params };
        const queryInput = { ...to.query };

        await maybeRedirect(assets.redirect, {
          params: paramsInput,
          query: queryInput,
        });

        schemas[name] = schema;

        const { params, query } = validatePage(schema, {
          params: paramsInput,
          query: queryInput,
        });

        const { loader } = assets;

        if (typeof loader === "function") {
          const value = await runLoader(name, () => {
            return loader({ params, query, signal: undefined });
          });

          // undefined does not survive JSON.stringify, thus null
          data[name] = value ?? null;
        }
      } catch (error) {
        const redirect = getRedirectResponse(error);

        if (redirect) {
          if (typeof window === "undefined") {
            throw error;
          }

          const target = new URL(redirect.location, window.location.href);
          const appBase = base === "/" ? "" : base.replace(/\/$/, "");

          const withinBase =
            appBase === "" ||
            target.pathname === appBase ||
            target.pathname.startsWith(`${appBase}/`);

          if (target.origin !== window.location.origin || !withinBase) {
            window.location.assign(target.href);
            return false;
          }

          return [
            target.pathname.slice(appBase.length) || "/",
            target.search,
            target.hash,
          ].join("");
        }

        reportRouteError(error);

        if (!errorPages[key] || !isOperationalError(error)) {
          throw error;
        }

        state.pageError[key] = error;
      }
    }

    state.loaderData = data;
    state.pageSchemas = schemas;

    // consumed: clear so client navigations refetch, and click-handlers don't reuse
    if (typeof window !== "undefined") {
      window.__KOSMO_HYDRATION_DATA__ = undefined;
    }

    return undefined;
  });
};

export const createRouters = (
  routes: Array<RouteRecordRaw>,
  {
    app,
    use,
  }: {
    app: Component;
    use?: Array<[plugin: Plugin, options: object | undefined]>;
  },
): {
  clientRouter: () => RouterFactoryReturn<Promise<App>>;
  serverRouter: (
    url: URL,
  ) => RouterFactoryReturn<
    Promise<App>,
    { loaderData: Record<string, unknown> }
  >;
} => {
  return {
    async clientRouter() {
      // a server-rendered page must be hydrated by an SSR app: createApp has no hydration,
      // so mount(root, true) would discard the server markup and render from scratch
      const component = window.__KOSMO_HYDRATION_BOOL__
        ? createSSRApp(app)
        : createApp(app);

      const state = createLoaderState();
      component.provide(LoaderStateKey, state);

      const router = createRouter({
        history: createWebHistory(base),
        routes,
        strict: true,
      });

      installLoaderGuard(router, state);

      component.use(router);

      if (Array.isArray(use)) {
        for (const [plugin, options] of use) {
          component.use(plugin, options);
        }
      }

      // resolve the initial route (and run its loaders) before mounting,
      // so the first client render matches the server-rendered markup
      await router.isReady();

      return { component };
    },

    async serverRouter(url) {
      const component = createSSRApp(app);

      const state = createLoaderState();
      component.provide(LoaderStateKey, state);

      const router = createRouter({
        history: createMemoryHistory(base),
        routes,
        strict: true,
      });

      // must be installed before push - the initial navigation
      // would otherwise skip the guard
      installLoaderGuard(router, state);

      /**
       * With no error listener, vue-router logs every navigation error itself.
       * A failed navigation still rejects `push` below, and the SSR server reports it.
       * */
      router.onError(() => {});

      let { pathname } = url;

      if ((base as string) !== "/") {
        // strip the base from pushed paths
        if (pathname === base) {
          pathname = "/";
        } else if (pathname.startsWith(`${base}/`)) {
          pathname = pathname.slice(base.length);
        }
      }

      await router.push(pathname + url.search);

      await router.isReady();

      /**
       * A navigation guard that sent the navigation elsewhere, `beforeRouteEnter` say,
       * leaves the router on another route than the one requested.
       * Rendered as is, that page would be served at the requested URL,
       * so it is thrown as a redirect instead, the way the SSR server takes one.
       * */
      const { redirectedFrom, fullPath } = router.currentRoute.value;

      if (redirectedFrom) {
        throw new Response(null, {
          status: 302,
          headers: { Location: router.resolve(fullPath).href },
        });
      }

      component.use(router);

      if (Array.isArray(use)) {
        for (const [plugin, options] of use) {
          component.use(plugin, options);
        }
      }

      return { component, loaderData: state.loaderData };
    },
  };
};

export default createRouterFactory<
  RouteRecordRaw,
  Promise<App>,
  { server: { loaderData: Record<string, unknown> } }
>();
