import {
  createRouter,
  intentPreload,
  type RouteDefinition,
} from "@solidjs/router";
import type { JSX } from "@solidjs/web";
import {
  type MaybeLoader,
  type PageAssets,
  parseSearchParams,
  type RouterFactoryReturn,
} from "kosmojs";
import {
  createRouterFactory,
  maybeRedirect,
  resolveModule,
} from "kosmojs/pages";
import type { ParentComponent } from "solid-js";

import { base } from "{{ createImport 'libCore' }}";

export const createRouters = (
  routes: Array<RouteDefinition>,
  { app }: { app: ParentComponent },
): {
  clientRouter: () => RouterFactoryReturn<JSX.Element>;
  serverRouter: (url: URL) => RouterFactoryReturn<Promise<() => JSX.Element>>;
} => {
  const Root = app;

  const Router = createRouter({
    routes,
    base,
    preloadLinks: intentPreload(),
  });

  const clientRouter = () => {
    const component = (
      <Router>{(routeProps) => <Root>{routeProps.children}</Root>}</Router>
    );
    return { component };
  };

  const serverRouter = async (url: URL) => {
    /**
     * Solid Router resolves a route while rendering it,
     * too late for a redirect once a stream's shell is out.
     * So the matched page's redirect is resolved here, before the render starts,
     * by the router's own matcher: same route and raw params the render would get.
     * Only page routes carry an `assetsLoader` - layouts are UI-only.
     * */
    for (const { info, params } of Router.match(url.pathname)) {
      const assetsLoader = info?.assetsLoader as
        | MaybeLoader<PageAssets>
        | undefined;

      if (assetsLoader) {
        const assets = await resolveModule(assetsLoader);

        await maybeRedirect(assets.redirect, {
          params,
          query: parseSearchParams(url),
        });
      }
    }

    const component = () => {
      return (
        <Router url={url.pathname + url.search}>
          {(routeProps) => <Root>{routeProps.children}</Root>}
        </Router>
      );
    };
    return { component };
  };

  return { clientRouter, serverRouter };
};

export default createRouterFactory<
  RouteDefinition,
  JSX.Element,
  {},
  RouterFactoryReturn<JSX.Element>,
  RouterFactoryReturn<Promise<() => JSX.Element>>
>();
