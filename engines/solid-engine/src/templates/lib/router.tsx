import { type RouteDefinition, Router } from "@solidjs/router";
import {
  createPathMatcher,
  join,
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
import type { JSX, ParentComponent } from "solid-js";

import { base, pageRouteMap } from "{{ createImport 'libCore' }}";

type RouteAsset = {
  name: string;
  assetsLoader: MaybeLoader<PageAssets>;
};

const collectRouteAssets = (
  routes: Array<RouteDefinition>,
  collected: Array<RouteAsset> = [],
): Array<RouteAsset> => {
  for (const route of routes) {
    const info = route.info as
      | { name?: string; assetsLoader?: MaybeLoader<PageAssets> }
      | undefined;

    if (info?.name && info.assetsLoader) {
      collected.push({ name: info.name, assetsLoader: info.assetsLoader });
    }

    if (route.children) {
      const children = Array.isArray(route.children)
        ? route.children
        : [route.children];
      collectRouteAssets(children, collected);
    }
  }

  return collected;
};

const resolveServerRedirect = async (
  url: URL,
  routes: Array<RouteDefinition>,
) => {
  for (const { name, assetsLoader } of collectRouteAssets(routes)) {
    const route = pageRouteMap[name as keyof typeof pageRouteMap];

    if (!route) {
      continue;
    }

    const { matcher } = createPathMatcher(join(base, route.pathPattern));
    const match = matcher(url.pathname);

    if (!match) {
      continue;
    }

    const assets = await resolveModule(assetsLoader);

    await maybeRedirect(assets.redirect, {
      params: match.params,
      query: parseSearchParams(url),
    });
    return;
  }
};

export const createRouters = (
  routes: Array<RouteDefinition>,
  { app }: { app: ParentComponent },
): {
  clientRouter: () => RouterFactoryReturn<JSX.Element>;
  serverRouter: (url: URL) => RouterFactoryReturn<Promise<() => JSX.Element>>;
} => {
  const clientRouter = () => {
    const component = (
      <Router root={app} base={base}>
        {routes}
      </Router>
    );
    return { component };
  };

  const serverRouter = async (url: URL) => {
    await resolveServerRedirect(url, routes);

    const component = () => {
      return (
        <Router root={app} base={base} url={url.pathname + url.search}>
          {routes}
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
