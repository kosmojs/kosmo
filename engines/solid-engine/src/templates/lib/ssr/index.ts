import {
  createRequestEvent,
  generateHydrationScript,
  type JSX,
  renderToStream as renderToStreamOrig,
} from "@solidjs/web";
import { provideRequestEvent } from "@solidjs/web/storage";
import type {
  RenderToStreamWrapper,
  RenderToStringWrapper,
  RouterFactoryReturn,
  SSRRenderWrapper,
} from "kosmojs";
import { serverRenderFactory } from "kosmojs/pages";

export const renderWrapper: SSRRenderWrapper = (context, render) => {
  const event = createRequestEvent(
    new Request(context.url ?? "http://ssr.local", {
      headers: new Headers(context.headers),
    }),
  );

  const result = provideRequestEvent(event as never, render);

  /**
   * Solid Router redirects on the server by writing to the request event, not by throwing:
   * `navigate()` and `query` redirects set `event.response` to a 3xx with a Location.
   * Read once the render settles, as the router may replace `event.response` while rendering;
   * such a response is then thrown as a Response,
   * the way the SSR server takes a redirect from every framework.
   * */
  const throwRouterRedirect = <T>(value: T): T => {
    const { status, headers } = event.response;
    const location = headers.get("Location");

    if (!location || status === undefined || status < 300 || status >= 400) {
      return value;
    }

    // the render is dropped, do not leave its stream producing
    const html = (value as { html?: unknown } | undefined)?.html;

    if (html instanceof ReadableStream) {
      void html.cancel().catch(() => {});
    }

    throw new Response(null, { status, headers: { Location: location } });
  };

  if (result instanceof Promise) {
    return result.then(throwRouterRedirect) as typeof result;
  }

  return throwRouterRedirect(result);
};

export const renderToString: RenderToStringWrapper<
  () => RouterFactoryReturn<Promise<() => JSX.Element>>,
  Parameters<typeof renderToStreamOrig>[1]
> = async (resolver, { headerTags = [], ...options } = {}) => {
  const { component } = await resolver();
  const html = await renderToStreamOrig(component, options);

  return {
    head: [...headerTags, generateHydrationScript()].join("\n"),
    html: html as string,
  };
};

export const renderToStream: RenderToStreamWrapper<
  () => RouterFactoryReturn<Promise<() => JSX.Element>>,
  Parameters<typeof renderToStreamOrig>[1]
> = async (resolver, { headerTags = [], ...options } = {}) => {
  const { component } = await resolver();
  const stream = renderToStreamOrig(component, options);

  return {
    head: [...headerTags, generateHydrationScript()].join("\n"),
    html: stream.readable,
  };
};

export default serverRenderFactory<true>();
