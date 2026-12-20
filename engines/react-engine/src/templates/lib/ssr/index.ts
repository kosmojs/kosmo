import { reportRecoveredError } from "virtual:kosmo/ssr-errors";
import type {
  RenderToStreamWrapper,
  RenderToStringWrapper,
  RouterFactoryReturn,
  SSRRenderWrapper,
} from "kosmojs";
import { serverRenderFactory } from "kosmojs/pages";
import type { JSX } from "react";
import {
  renderToReadableStream,
  renderToString as renderToStringOrig,
} from "react-dom/server";

export const renderWrapper: SSRRenderWrapper = (_context, render) => render();

export const renderToString: RenderToStringWrapper<
  () => RouterFactoryReturn<Promise<JSX.Element>>,
  Parameters<typeof renderToStringOrig>[1]
> = async (resolver, { headerTags = [], ...options } = {}) => {
  const { component } = await resolver();
  return {
    head: [...headerTags].join("\n"),
    html: renderToStringOrig(component, options),
  };
};

export const renderToStream: RenderToStreamWrapper<
  () => RouterFactoryReturn<Promise<JSX.Element>>,
  Parameters<typeof renderToReadableStream>[1]
> = async (resolver, { headerTags = [], ...options } = {}) => {
  const { component } = await resolver();
  return {
    head: [...headerTags].join("\n"),
    html: await renderToReadableStream(component, {
      ...options,
      /**
       * Called with every error thrown while rendering, including one React recovers from
       * by rendering the client fallback of the enclosing Suspense boundary.
       * Handed to the SSR server for reporting, in place of React's default console logging.
       * The legacy `renderToString` has no such hook, a string render never reports these.
       * */
      onError(error, errorInfo) {
        reportRecoveredError(error);
        return options.onError?.(error, errorInfo);
      },
    }),
  };
};

export default serverRenderFactory();
