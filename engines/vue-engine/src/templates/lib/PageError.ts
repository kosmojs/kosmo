import { defineComponent, h, onErrorCaptured, ref, watch } from "vue";
import {
  onBeforeRouteLeave,
  onBeforeRouteUpdate,
  useRoute,
  useRouter,
} from "vue-router";

import { isOperationalError, type PageSchemaLoader } from "./base";
import { providePageSchema } from "./PageSchema";
import type { RouterWithLoaderData } from "./router";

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
export const withOperationalErrorGuard = (
  name: string,
  key: string,
  Page: unknown,
  schemaLoader?: PageSchemaLoader,
) => {
  const pageOptions = { ...(Page as Record<string, any>) };
  const pageBeforeRouteUpdate = pageOptions.beforeRouteUpdate;
  const pageBeforeRouteLeave = pageOptions.beforeRouteLeave;

  /**
   * The wrapper inherits the page's options,
   * so `beforeRouteEnter` - which has no composition API equivalent - is already on the route component.
   * Setup/render are replaced; update/leave are registered below with the page instance as `this`.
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
      const router = useRouter() as RouterWithLoaderData;
      const route = useRoute();
      const page = ref();
      const error = ref<unknown>(router.__pageError?.[key]);

      if (schemaLoader) {
        providePageSchema({
          name,
          schema: router.__pageSchemas?.[name],
        });
      }

      watch(
        () => route.fullPath,
        () => {
          error.value = router.__pageError?.[key];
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
            delete router.__pageError?.[key];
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

        return h(Page as never, { ...props, ...attrs, ref: page });
      };
    },
  });
};
