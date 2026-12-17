import type { RouterFactoryReturn } from "kosmojs";
import {
  clientRenderFactory,
  createNavigationListener,
  withNavigationScope,
} from "kosmojs/pages";
import { hydrate as hydrateOrig, render } from "preact";

import type { RawRoute, RouteComponent } from "../base";

type Resolver = () => RouterFactoryReturn<
  Promise<RouteComponent>,
  { routes: Array<RawRoute> }
>;

/**
 * Re-render on client-side navigation: resolve the destination
 * with the same resolver the first render used,
 * then render the new tree over the mounted one.
 * */
const listen = (
  routes: Array<RawRoute>,
  resolver: Resolver,
  root: HTMLElement,
) => {
  return createNavigationListener({
    match(url) {
      return routes.some(({ regexp }) => regexp.test(url.pathname));
    },
    async render(url, signal) {
      const { component } = await withNavigationScope(
        { url, signal },
        resolver,
      );
      signal.throwIfAborted();
      // synchronous - the DOM shows the new page once it returns
      render(component, root);
    },
  });
};

export const hydrate = async (resolver: Resolver, root: HTMLElement) => {
  const { component, routes } = await resolver();
  hydrateOrig(component, root);
  window.__KOSMO_HYDRATION_DATA__ = undefined;
  listen(routes, resolver, root);
};

export const mount = async (resolver: Resolver, root: HTMLElement) => {
  const { component, routes } = await resolver();
  render(component, root);
  listen(routes, resolver, root);
};

export default clientRenderFactory();
