import {
  type App,
  type Component,
  createApp,
  createSSRApp,
  type Plugin,
} from "vue";
import {
  createMemoryHistory,
  createRouter,
  createWebHistory,
  type RouteRecordRaw,
  type Router,
} from "vue-router";

import {
  createRouterFactory,
  isOperationalError,
  type PageSchemaLoader,
  type PageValidationSchemas,
  type RouterFactoryReturn,
  unwrapPageSchema,
  validatePage,
} from "./base";

import { base } from "{{ createImport 'libCore' }}";
import { errorPages } from "{{ createImport 'libPages' 'errors' }}";

export type RouterWithLoaderData = Router & {
  __loaderData: Record<string, unknown>;
  __pageError: Record<string, unknown>;
  __pageSchemas: Record<string, PageValidationSchemas | undefined>;
};

const runLoader = async (
  key: string,
  route: unknown,
  fetcher: (r: never) => Promise<unknown>,
) => {
  if (typeof window === "undefined" || !window.__KOSMO_HYDRATION_DATA__) {
    return fetcher(route as never);
  }
  return key in window.__KOSMO_HYDRATION_DATA__
    ? window.__KOSMO_HYDRATION_DATA__[key]
    : fetcher(route as never);
};

/**
 * Installs a beforeResolve guard that validates each matched page's contract,
 * then runs its loader (layouts + leaf) before navigation commits,
 * so a rejected page never fetches and components read data synchronously at render -
 * no onServerPrefetch, no Suspense.
 *
 * A layout can wrap multiple pages with different contracts, so it has none of its own:
 * only routes carrying a `schemaLoader` validate,
 * and only the page wrapper provides that schema to the hooks.
 * */
const installLoaderGuard = (router: RouterWithLoaderData) => {
  router.__loaderData = {};
  router.__pageError = {};
  router.__pageSchemas = {};

  router.beforeResolve(async (to) => {
    const data: RouterWithLoaderData["__loaderData"] = {};
    const schemas: RouterWithLoaderData["__pageSchemas"] = {};

    router.__pageError = {};

    for (const { name, meta } of to.matched) {
      if (!name || typeof name !== "string" || !meta?.module) {
        continue;
      }

      const key = (meta?.errorKey as string | undefined) ?? name;

      try {
        /**
         * Validate the page contract before its loader runs:
         * a page that rejects its query must not fetch data for it,
         * and its failure must be the `ValidationError`,
         * not the `FetchError` of a request the loader should never have made.
         * */
        if (meta.schemaLoader) {
          const loaded = await (meta.schemaLoader as PageSchemaLoader)();
          const schema = unwrapPageSchema(loaded);

          schemas[name] = schema;

          validatePage(schema, {
            params: to.params as Record<string, unknown>,
            query: to.query as Record<string, unknown>,
          });
        }

        const { loader } =
          typeof meta.module === "function" //
            ? await meta.module()
            : {};

        if (loader) {
          await runLoader(name, to, loader as never).then((v) => {
            // undefined does not survive JSON.stringify, thus null
            data[name] = v ?? null;
          });
        }
      } catch (error) {
        if (!errorPages[key] || !isOperationalError(error)) {
          throw error;
        }
        router.__pageError[key] = error;
      }
    }

    router.__loaderData = data;
    router.__pageSchemas = schemas;

    // consumed: clear so client navigations refetch, and click-handlers don't reuse
    if (typeof window !== "undefined") {
      window.__KOSMO_HYDRATION_DATA__ = undefined;
    }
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

      const router = createRouter({
        history: createWebHistory(base),
        routes,
        strict: true,
      });

      installLoaderGuard(router as never);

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

      const router = createRouter({
        history: createMemoryHistory(base),
        routes,
        strict: true,
      }) as RouterWithLoaderData;

      // must be installed before push - the initial navigation
      // would otherwise skip the guard
      installLoaderGuard(router);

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

      return { component, loaderData: router.__loaderData };
    },
  };
};

export default createRouterFactory<
  RouteRecordRaw,
  Promise<App>,
  { server: { loaderData: Record<string, unknown> } }
>();
