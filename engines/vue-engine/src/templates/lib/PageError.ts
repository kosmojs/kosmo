import {
  isOperationalError,
  type MaybeLoader,
  type PageValidationSchemas,
} from "kosmojs";
import {
  type Component,
  defineComponent,
  h,
  inject,
  onErrorCaptured,
  ref,
  watch,
} from "vue";
import {
  type NavigationGuard,
  onBeforeRouteLeave,
  onBeforeRouteUpdate,
  useRoute,
} from "vue-router";

import { providePageSchema } from "./PageSchema";
import { LoaderStateKey } from "./router";

import { handledErrors } from "{{ createImport 'lib' 'ssr/errors' }}";
import { errorPages } from "{{ createImport 'libPages' 'errors' }}";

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
type RouteComponentOptions = {
  beforeRouteUpdate?: NavigationGuard;
  beforeRouteLeave?: NavigationGuard;
};

export const withOperationalErrorGuard = (
  name: string,
  key: string,
  Page: Component,
  schemaLoader?: MaybeLoader<PageValidationSchemas>,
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

      if (schemaLoader) {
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
        if (!errorPages[key] || !isOperationalError(caught)) {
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
        if (typeof caught === "object" && caught) {
          handledErrors.set(caught, true);
        }

        const cause = (caught as { cause?: unknown } | undefined)?.cause;

        if (cause && typeof cause === "object") {
          handledErrors.set(cause, true);
        }

        return h(errorPages[key] as never, {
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
        const ErrorPage = errorPages[key] as never;

        if (error.value && ErrorPage) {
          return errorPage(error.value);
        }

        return h(Page as never, {
          ...props,
          ...attrs,
          /**
           * Vue reuses the page component when only params or query change.
           * Keying page routes by fullPath remounts the page
           * so its setup reads the new loader data;
           * layouts have no schemaLoader and stay mounted.
           * */
          ...(schemaLoader ? { key: route.fullPath } : {}),
          ref: page,
        });
      };
    },
  });
};
