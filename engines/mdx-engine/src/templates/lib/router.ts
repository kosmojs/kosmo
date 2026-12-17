import type { RouterFactoryReturn } from "kosmojs";
import { createRouterFactory } from "kosmojs/pages";
import type { ComponentType } from "preact";

import {
  createRouter,
  type RawRoute,
  type Route,
  type RouteComponent,
} from "./base";

export const createRouters = (
  routes: Array<RawRoute>,
  {
    app,
    components,
  }: {
    app: ComponentType;
    components: Record<string, ComponentType<never>>;
  },
): {
  clientRouter: () => RouterFactoryReturn<
    Promise<RouteComponent>,
    { routes: Array<RawRoute> }
  >;
  serverRouter: (
    url: URL,
  ) => RouterFactoryReturn<Promise<RouteComponent>, { route: Route }>;
} => {
  const router = createRouter(routes, app, { components });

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
  { client: { routes: Array<RawRoute> }; server: { route: Route } }
>();
