import type { LazyLoader, MaybeLoader, PageAssets } from "kosmojs";
import { resolveModule } from "kosmojs/pages";
import type { Component } from "vue";

import { withOperationalErrorGuard } from "./PageError";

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
