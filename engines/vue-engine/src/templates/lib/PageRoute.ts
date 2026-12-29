import { reportHandledError } from "virtual:kosmo/ssr-errors";
import {
  HTTPError,
  isOperationalError,
  type LazyLoader,
  type MaybeLoader,
  type PageAssets,
  type PageErrorProps,
  type PageValidationSchemas,
} from "kosmojs";
import { type RouteContext, resolveModule } from "kosmojs/pages";
import {
  type Component,
  defineComponent,
  h,
  type InjectionKey,
  inject,
  onErrorCaptured,
  provide,
  ref,
  watch,
} from "vue";
import {
  type NavigationGuard,
  onBeforeRouteLeave,
  onBeforeRouteUpdate,
  useRoute,
} from "vue-router";

import { errorPages } from "{{ createImport 'libPages' 'errors' }}";
import RootErrorPage from "{{ createImport 'pages' 'error.vue' }}";

export type Route = RouteContext;

export type LoaderState = {
  loaderData: Record<string, unknown>;
  pageError: Record<string, unknown>;
  pageSchemas: Record<string, PageValidationSchemas | undefined>;
};

export const LoaderStateKey: InjectionKey<LoaderState> = Symbol(
  // unique per module
  "kosmo-loader-state",
);

export const createLoaderState = (): LoaderState => {
  return { loaderData: {}, pageError: {}, pageSchemas: {} };
};

type PageSchemaContextValue = {
  name: string;
  schema: PageValidationSchemas | undefined;
};

const PageSchemaKey: InjectionKey<PageSchemaContextValue> = Symbol(
  // unique per module
  "kosmo-page-schema",
);

/**
 * The page wrapper provides the schema it validated through.
 * A layout has no page schema and provides nothing,
 * so the hooks fall back to the router's raw values there.
 * */
const providePageSchema = (value: PageSchemaContextValue) => {
  provide(PageSchemaKey, value);
};

export const usePageSchema = () => {
  return inject(PageSchemaKey, undefined);
};

type RouteComponentOptions = {
  beforeRouteUpdate?: NavigationGuard;
  beforeRouteLeave?: NavigationGuard;
};

/**
 * A route-level error boundary that renders the nearest `error.<ext>`.
 *
 * Only operational errors (ValidationError, FetchError, HTTPError) are shown;
 * a rendering bug propagates, so it reaches the layout boundary above it.
 *
 * The router's loader guard validates the page contract before the page loader runs
 * and records the failure on the route.
 * This wrapper also provides the validated page schema to the hooks through context;
 * layouts pass no schema loader, so they keep the router's raw values.
 * */
const withOperationalErrorGuard = (
  name: string,
  key: string,
  Page: Component,
  assetsLoader?: MaybeLoader<PageAssets>,
) => {
  const routeOptions = Page as Component & RouteComponentOptions;
  const pageBeforeRouteUpdate = routeOptions.beforeRouteUpdate;
  const pageBeforeRouteLeave = routeOptions.beforeRouteLeave;
  const pageOptions: Record<string, unknown> = { ...routeOptions };

  /**
   * The wrapper inherits the page's options,
   * so `beforeRouteEnter` - which has no composition API equivalent - is already on the route component.
   * setup/render are replaced; update/leave are registered below with the page instance as `this`.
   * */
  for (const option of [
    "beforeRouteUpdate",
    "beforeRouteLeave",
    "setup",
    "render",
    "ssrRender",
    "__ssrInlineRender",
    "__vccOpts",
  ]) {
    delete pageOptions[option];
  }

  return defineComponent({
    ...pageOptions,
    name: "PageWithOperationalError",
    setup(props, { attrs }) {
      const state = inject(LoaderStateKey);
      if (!state) {
        throw new Error(
          "withOperationalErrorGuard must be used inside the app",
        );
      }
      const route = useRoute();
      const page = ref();
      const error = ref<unknown>(state.pageError[key]);

      if (assetsLoader) {
        providePageSchema({
          name,
          schema: state.pageSchemas[name],
        });
      }

      watch(
        () => route.fullPath,
        () => {
          error.value = state.pageError[key];
        },
      );

      onErrorCaptured((caught) => {
        if (!isOperationalError(caught)) {
          return true;
        }
        error.value = caught;
        return false;
      });

      if (typeof pageBeforeRouteUpdate === "function") {
        onBeforeRouteUpdate((to, from, next) => {
          return pageBeforeRouteUpdate.call(page.value, to, from, next);
        });
      }

      if (typeof pageBeforeRouteLeave === "function") {
        onBeforeRouteLeave((to, from, next) => {
          return pageBeforeRouteLeave.call(page.value, to, from, next);
        });
      }

      const errorPage = (caught: unknown) => {
        reportHandledError(caught);

        return h((errorPages[key] ?? RootErrorPage) as never, {
          kind: isOperationalError(caught),
          error: caught,
          reset: () => {
            error.value = undefined;
            delete state.pageError[key];
          },
          params: route.params,
          query: route.query,
        });
      };

      return () => {
        if (error.value) {
          return errorPage(error.value);
        }

        return h(Page as never, {
          ...props,
          ...attrs,
          /**
           * Vue reuses the page component when only params or query change.
           * Keying page routes by fullPath remounts the page
           * so its setup reads the new loader data;
           * layouts have no assetsLoader and stay mounted.
           * */
          ...(assetsLoader ? { key: route.fullPath } : {}),
          ref: page,
        });
      };
    },
  });
};

type PageComponentOptions = {
  name: string;
  key: string;
  assetsLoader?: MaybeLoader<PageAssets>;
} & (
  | {
      lazy: true;
      component: LazyLoader<Component>;
    }
  | {
      lazy: false;
      component: Component;
    }
);

export const createPageComponent = (options: PageComponentOptions) => {
  const { name, key, assetsLoader } = options;

  if (options.lazy) {
    return async () => {
      const page = await resolveModule(options.component);
      return withOperationalErrorGuard(name, key, page, assetsLoader);
    };
  }

  return withOperationalErrorGuard(name, key, options.component, assetsLoader);
};

/**
 * The catch-all route: renders the root `pages/error.*` with a synthetic 404.
 * */
export const NotFound = defineComponent({
  name: "NotFound",
  setup() {
    return () => {
      return h(RootErrorPage, {
        kind: "http",
        error: new HTTPError([404, "Not Found"]),
        params: {},
        query: {},
      } satisfies PageErrorProps);
    };
  },
});
