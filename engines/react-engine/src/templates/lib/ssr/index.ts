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
    html: await renderToReadableStream(component, options),
  };
};

export default serverRenderFactory();
