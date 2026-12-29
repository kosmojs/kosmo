import type { RouterFactoryReturn } from "kosmojs";
import { createRouterFactory } from "kosmojs/pages";
import { type ComponentType, createElement, type JSX, Suspense } from "react";
import {
  createBrowserRouter,
  createStaticHandler,
  createStaticRouter,
  type RouteObject,
  RouterProvider,
  StaticRouterProvider,
} from "react-router";

import { base } from "{{ createImport 'libCore' }}";

const normalizeRedirect = (response: Response, url: URL) => {
  const location = response.headers.get("Location");

  if (!location) {
    return response;
  }

  const target = new URL(location, url);

  if (target.origin !== url.origin) {
    return response;
  }

  const headers = new Headers(response.headers);

  headers.set("Location", target.pathname + target.search + target.hash);

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
};

export const createRouters = (
  routes: Array<RouteObject>,
  { app }: { app: ComponentType },
): {
  clientRouter: () => RouterFactoryReturn<Promise<JSX.Element>>;
  serverRouter: (url: URL) => RouterFactoryReturn<Promise<JSX.Element>>;
} => {
  /**
   * Root Suspense boundary for apps that provide no `<Suspense>` of their own.
   * A user boundary inside the app is nearer to page suspension and wins over it.
   * It wraps the app component route, not the router provider,
   * so server/client boundaries line up without catching the hydration script.
   * */
  const Root = () => {
    return createElement(Suspense, { fallback: null }, createElement(app));
  };

  const routeStack = [
    {
      path: "/",
      Component: Root,
      children: routes,
    },
  ];

  const handler = createStaticHandler(routeStack, { basename: base });

  const clientRouter = async () => {
    /**
     * React Router serializes loader errors into plain `Error` objects for hydration,
     * dropping the operational class the error file matches on.
     * Drop the serialized errors so the client re-runs those loaders
     * and the boundary receives the original ValidationError/FetchError/HTTPError.
     * */
    const hydrationData = (
      window as unknown as {
        __staticRouterHydrationData?: Record<string, unknown>;
      }
    ).__staticRouterHydrationData;

    const router = createBrowserRouter(routeStack, {
      basename: base,
      ...(hydrationData
        ? { hydrationData: { ...hydrationData, errors: null } }
        : {}),
    });
    const component = <RouterProvider router={router} />;
    return { component };
  };

  const serverRouter = async (url: URL) => {
    let context: Awaited<ReturnType<typeof handler.query>>;

    try {
      context = await handler.query(new Request(url.href));
    } catch (error) {
      if (error instanceof Response) {
        throw normalizeRedirect(error, url);
      }
      throw error;
    }

    if (context instanceof Response) {
      // handled by SSR server
      throw normalizeRedirect(context, url);
    }

    const router = createStaticRouter(routeStack, context);
    const component = (
      <StaticRouterProvider router={router} context={context} />
    );

    return { component };
  };

  return { clientRouter, serverRouter };
};

export default createRouterFactory<RouteObject, Promise<JSX.Element>>();
