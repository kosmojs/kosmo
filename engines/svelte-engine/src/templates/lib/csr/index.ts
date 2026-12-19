import type { RouterFactoryReturn } from "kosmojs";
import {
  clientRenderFactory,
  createNavigationListener,
  getRedirectResponse,
  withNavigationScope,
} from "kosmojs/pages";
import { hydrate as hydrateOrig, mount as mountOrig, tick } from "svelte";

import type { LayoutsProps, RawRoute, RouteComponent } from "../base";
import { createLayoutsProps } from "../state.svelte";

type Resolver = () => RouterFactoryReturn<
  Promise<RouteComponent>,
  { routes: Array<RawRoute> }
>;

/**
 * Re-render on client-side navigation:
 * resolve the destination with the same resolver the first render used,
 * then swap the props of the mounted <Layouts> -
 * layouts shared by both routes stay mounted, the page is mounted anew.
 * */
const listen = (
  routes: Array<RawRoute>,
  resolver: Resolver,
  update: (props: LayoutsProps) => void,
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
      update(component.props);
      await tick();
    },
  });
};

const resolve = async (resolver: Resolver) => {
  try {
    return await resolver();
  } catch (error) {
    const redirect = getRedirectResponse(error);

    if (redirect) {
      window.location.assign(redirect.location);
      return new Promise<never>(() => {});
    }

    throw error;
  }
};

export const hydrate = async (resolver: Resolver, root: HTMLElement) => {
  const { component, routes } = await resolve(resolver);
  const { props, update } = createLayoutsProps(component.props);
  hydrateOrig(component.Component, { target: root, props });
  window.__KOSMO_HYDRATION_DATA__ = undefined;
  listen(routes, resolver, update);
};

export const mount = async (resolver: Resolver, root: HTMLElement) => {
  const { component, routes } = await resolve(resolver);
  const { props, update } = createLayoutsProps(component.props);
  mountOrig(component.Component, { target: root, props });
  listen(routes, resolver, update);
};

export default clientRenderFactory();
