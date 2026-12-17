import type {
  RenderToStreamWrapper,
  RenderToStringWrapper,
  RouterFactoryReturn,
  SSRRenderWrapper,
} from "kosmojs";
import { serverRenderFactory } from "kosmojs/pages";
import type { JSX } from "solid-js";
import {
  generateHydrationScript,
  renderToStream as renderToStreamOrig,
  type renderToStringAsync,
} from "solid-js/web";
import { provideRequestEvent } from "solid-js/web/storage";

/**
 * Solid Router redirects on the server by writing to the request event, not by throwing:
 * `<Navigate>`, `navigate()` and a `query` returning `redirect()`
 * set `event.response` to a 3xx with a Location.
 * Once rendered, such a response is thrown as a Response,
 * the way the SSR server takes a redirect from every framework.
 * */
const maybeRedirect = (response: { status: number; headers: Headers }) => {
  const location = response.headers.get("Location");
  if (location && response.status >= 300 && response.status < 400) {
    throw new Response(null, {
      status: response.status,
      headers: { Location: location },
    });
  }
};

export const renderWrapper: SSRRenderWrapper = (context, render) => {
  const event = {
    request: new Request(context.url ?? "http://ssr.local", {
      headers: new Headers(context.headers),
    }),
    locals: {},
    response: { status: 200, headers: new Headers() },
  };

  const result = provideRequestEvent(event as never, render);

  // read after the render settles:
  // the router may replace event.response while rendering

  if (result instanceof Promise) {
    return result.then((value) => {
      maybeRedirect(event.response);
      return value;
    }) as typeof result;
  }

  maybeRedirect(event.response);

  return result;
};

export const renderToString: RenderToStringWrapper<
  () => RouterFactoryReturn<JSX.Element>,
  Parameters<typeof renderToStringAsync>[1]
> = async (
  resolver,
  { headerTags = [], timeoutMs = 30_000, ...options } = {},
) => {
  /**
   * renderToStringAsync adaptation.
   * Solid arms its internal timeout before invoking the component,
   * so a component throwing synchronously leaves that timeout promise orphaned -
   * its rejection, 30s later, is unhandled and fatal to the process.
   * renderToStream's thenable resolves with the same html;
   * deferring the call turns a sync throw into an immediate, catchable rejection carrying the real error,
   * and the replacement timeout below is pre-observed, so it can never reject unhandled.
   * */
  let timeoutHandle: ReturnType<typeof setTimeout> | undefined;

  const timeout = new Promise<never>((_, reject) => {
    timeoutHandle = setTimeout(() => {
      reject(new Error("SSR: solid render timed out"));
    }, timeoutMs);
  });

  timeout.catch(() => {});

  try {
    return {
      head: [...headerTags, generateHydrationScript()].join("\n"),
      html: await Promise.race([
        Promise.resolve().then(() => {
          // typed as a stream handle, but resolving to the full html at runtime.
          // renderToStringAsync itself races it the same way.
          return renderToStreamOrig(
            () => resolver().component,
            options,
          ) as unknown as Promise<string>;
        }),
        timeout,
      ]),
    };
  } finally {
    clearTimeout(timeoutHandle);
  }
};

export const renderToStream: RenderToStreamWrapper<
  () => RouterFactoryReturn<JSX.Element>,
  Parameters<typeof renderToStreamOrig>[1]
> = async (resolver, { headerTags = [], ...options } = {}) => {
  const stream = renderToStreamOrig(() => resolver().component, options);
  const { readable, writable } = new TransformStream<string, string>();
  /**
   * On failure, pipeTo aborts the writable, which errors the readable side
   * and surfaces the error to the stream consumer;
   * catching here only keeps the rejection from escaping as an unhandled one.
   * */
  void Promise.resolve(stream.pipeTo(writable)).catch(() => {});
  return {
    head: [...headerTags, generateHydrationScript()].join("\n"),
    html: readable,
  };
};

export default serverRenderFactory<true>();
