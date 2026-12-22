import {
  createRequestEvent,
  escape as escapeNode,
  generateHydrationScript,
  type JSX,
  renderToStream as renderToStreamOrig,
  resolveSSRNode,
} from "@solidjs/web";
import { provideRequestEvent } from "@solidjs/web/storage";
import {
  isOperationalError,
  type RenderToStreamWrapper,
  type RenderToStringWrapper,
  type RouterFactoryReturn,
  type SSRRenderWrapper,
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

/**
 * A component throwing in the first, synchronous render pass
 * escapes Solid's `renderToStream` yet leaves the render running:
 * whatever it left pending - loader data, `<Loading>` boundaries -
 * settles later against a render that never finished its setup,
 * and rejects unhandled, which is fatal to the SSR process.
 *
 * So the first pass is resolved here, inside the render root, the way Solid resolves it.
 * A failure is kept from escaping, the render is torn down through its signal,
 * and only then is the error thrown, so it fails the request without leaving work behind.
 * */
const renderRoot = (
  component: () => JSX.Element,
  options: NonNullable<Parameters<typeof renderToStreamOrig>[1]>,
) => {
  const controller = new AbortController();
  const { onError, ...restOptions } = options;

  let failure: { error: unknown } | undefined;

  const stream = renderToStreamOrig(
    () => {
      try {
        return resolveSSRNode(escapeNode(component()));
      } catch (error) {
        failure = { error };
        return undefined;
      }
    },
    {
      ...restOptions,
      /**
       * Solid's production SSR build replaces errors with a generic Error
       * before they reach an `<Errored>` boundary,
       * unless the per-render `onError` hook preserves them.
       * Operational errors must keep their identity
       * so error files can render them with their status.
       * */
      onError(error, context) {
        const mapped = onError?.(error, context);
        if (mapped !== undefined) {
          return mapped;
        }
        if (isOperationalError(error)) {
          return error;
        }
        return undefined;
      },
      signal: options.signal
        ? AbortSignal.any([options.signal, controller.signal])
        : controller.signal,
    },
  );

  if (failure) {
    controller.abort();
    throw failure.error;
  }

  return stream;
};

export const renderToString: RenderToStringWrapper<
  () => RouterFactoryReturn<Promise<() => JSX.Element>>,
  Parameters<typeof renderToStreamOrig>[1]
> = async (resolver, { headerTags = [], ...options } = {}) => {
  const { component } = await resolver();
  const html = await renderRoot(component, options);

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
  const stream = renderRoot(component, options);

  return {
    head: [...headerTags, generateHydrationScript()].join("\n"),
    html: stream.readable,
  };
};

export default serverRenderFactory<true>();
