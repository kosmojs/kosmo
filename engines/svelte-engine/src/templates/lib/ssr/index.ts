import type {
  RenderToStringWrapper,
  RouterFactoryReturn,
  SSRRenderWrapper,
} from "kosmojs";
import { serverRenderFactory } from "kosmojs/pages";
import { render as renderOrig } from "svelte/server";

import type { Route, RouteComponent } from "../base";

const createHydrationScript = (loaderData: Route["loaderData"]) => {
  return loaderData
    ? `<script>window.__KOSMO_HYDRATION_DATA__ = JSON.parse(${JSON.stringify(JSON.stringify(loaderData))});</script>`
    : undefined;
};

export const renderWrapper: SSRRenderWrapper = (_context, render) => render();

export const renderToString: RenderToStringWrapper<
  () => RouterFactoryReturn<Promise<RouteComponent>, { route: Route }>
> = async (resolver, { headerTags = [] } = {}) => {
  const { component, route } = await resolver();

  const { head, body } = await renderOrig(component.Component, {
    props: component.props,
  });

  const script = createHydrationScript(route.loaderData);

  return {
    head: [...headerTags, head, ...(script ? [script] : [])]
      .filter(Boolean)
      .join("\n"),
    html: body,
  };
};

// svelte/server exposes only render() - no web-stream renderer -
// so this folder is string-only SSR.

export default serverRenderFactory<false>();
