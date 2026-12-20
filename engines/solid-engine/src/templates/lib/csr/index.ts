import type { JSX } from "@solidjs/web";
import { hydrate as hydrateOrig, render } from "@solidjs/web";
import type { RouterFactoryReturn } from "kosmojs";
import { clientRenderFactory } from "kosmojs/pages";

export const hydrate = async (
  resolver: () => RouterFactoryReturn<JSX.Element>,
  root: HTMLElement,
  opts?: Parameters<typeof hydrateOrig>[2],
) => {
  hydrateOrig(() => resolver().component, root, opts);
};

export const mount = async (
  resolver: () => RouterFactoryReturn<JSX.Element>,
  root: HTMLElement,
  init?: Parameters<typeof render>[2],
  opts?: Parameters<typeof render>[3],
) => {
  render(() => resolver().component, root, init, opts);
};

export default clientRenderFactory();
