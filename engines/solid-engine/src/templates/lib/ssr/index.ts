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

/**
 * Solid Router redirects on the server by writing to the request event, not by throwing:
 * `navigate()` and `query` redirects set `event.response` to a 3xx with a Location.
 * Once rendered, such a response is thrown as a Response,
 * the way the SSR server takes a redirect from every framework.
 * */
const maybeRedirect = (response: { status?: number; headers: Headers }) => {
  const location = response.headers.get("Location");
  if (
    location &&
    response.status !== undefined &&
    response.status >= 300 &&
    response.status < 400
  ) {
    throw new Response(null, {
      status: response.status,
      headers: { Location: location },
    });
  }
};

export const renderWrapper: SSRRenderWrapper = (context, render) => {
  const event = createRequestEvent(
    new Request(context.url ?? "http://ssr.local", {
      headers: new Headers(context.headers),
    }),
  );

  const result = provideRequestEvent(event as never, render);

  // read after the render settles:
  // the router may replace event.response while rendering

  const resolveRedirect = <T>(value: T): T => {
    try {
      maybeRedirect(event.response);
    } catch (error) {
      const {
        html: { cancel },
      } = { html: { cancel: Promise.resolve }, ...value };
      if (typeof cancel === "function") {
        void cancel().catch(() => {});
      }
      throw error;
    }
    return value;
  };

  if (result instanceof Promise) {
    return result.then(resolveRedirect) as typeof result;
  }

  return resolveRedirect(result);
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
