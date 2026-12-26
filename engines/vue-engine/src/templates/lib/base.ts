import {
  HTTPError,
  type LazyLoader,
  type MaybeLoader,
  type PageAssets,
  type PageErrorProps,
} from "kosmojs";
import { type RouteContext, resolveModule } from "kosmojs/pages";
import { type Component, defineComponent, h } from "vue";

import { withOperationalErrorGuard } from "./PageError";

import RootErrorPage from "{{ createImport 'pages' 'error.vue' }}";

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
export type Route = RouteContext;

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
