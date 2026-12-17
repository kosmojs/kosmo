import type {
  RenderToStreamWrapper,
  RenderToStringWrapper,
  RouterFactoryReturn,
  SSRRenderWrapper,
} from "kosmojs";
import { serverRenderFactory } from "kosmojs/pages";
import type { App } from "vue";
import {
  renderToString as renderToStringOrig,
  renderToWebStream,
} from "vue/server-renderer";

export const baseHeaderTags = (): Array<string> => [];

const createHydrationScript = (loaderData: Record<string, unknown>) => {
  return loaderData
    ? `<script>window.__KOSMO_HYDRATION_DATA__ = JSON.parse(${JSON.stringify(JSON.stringify(loaderData))});</script>`
    : undefined;
};

export const renderWrapper: SSRRenderWrapper = (_context, render) => render();

export const renderToString: RenderToStringWrapper<
  () => RouterFactoryReturn<
    Promise<App>,
    { loaderData: Record<string, unknown> }
  >,
  Parameters<typeof renderToStringOrig>[1]
> = async (resolver, { headerTags = [], context = {} } = {}) => {
  const { component, loaderData } = await resolver();
  const html = await renderToStringOrig(component, context);
  const script = createHydrationScript(loaderData);
  return {
    head: [...headerTags, ...(script ? [script] : [])].join("\n"),
    html,
  };
};

export const renderToStream: RenderToStreamWrapper<
  () => RouterFactoryReturn<
    Promise<App>,
    { loaderData: Record<string, unknown> }
  >,
  Parameters<typeof renderToWebStream>[1]
> = async (resolver, { headerTags = [], context = {} } = {}) => {
  const { component, loaderData } = await resolver();

  /**
   * loaderData is fully resolved before streaming starts,
   * so the hydration script ships in head - same as string mode.
   * Head is written with the shell,
   * guaranteeing delivery even when the stream errors mid-body.
   * */
  const script = createHydrationScript(loaderData);

  return {
    head: [...headerTags, ...(script ? [script] : [])].join("\n"),
    html: renderToWebStream(component, context),
  };
};

export default serverRenderFactory();
