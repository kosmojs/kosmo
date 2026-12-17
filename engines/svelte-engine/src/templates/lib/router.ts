import type { RouterFactoryReturn } from "kosmojs";
import { createRouterFactory } from "kosmojs/pages";

import {
  type AnyComponent,
  createRouter,
  type RawRoute,
  type Route,
  type RouteComponent,
} from "./base";
import Layouts from "./Layouts.svelte";

export const createRouters = (
  routes: Array<RawRoute>,
  { app }: { app: AnyComponent },
): {
  clientRouter: () => RouterFactoryReturn<
    Promise<RouteComponent>,
    { routes: Array<RawRoute> }
  >;
  serverRouter: (
    url: URL,
  ) => RouterFactoryReturn<Promise<RouteComponent>, { route: Route }>;
} => {
  /**
   * <Layouts> is injected here rather than imported by ./svelte,
   * so the core router stays a plain module
   * and there is no .ts <-> .svelte import cycle.
   * */
  const router = createRouter(routes, app, Layouts);

  return {
    clientRouter() {
      return router.resolve();
    },
    serverRouter(url) {
      return router.resolve(url);
    },
  };
};

export default createRouterFactory<
  RawRoute,
  Promise<RouteComponent>,
  {
    client: { routes: Array<RawRoute> };
    server: { route: Route };
  }
>();
