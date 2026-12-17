import type { RouterFactoryReturn } from "kosmojs";
import { clientRenderFactory } from "kosmojs/pages";
import type { JSX } from "react";
import {
  createRoot,
  type HydrationOptions,
  hydrateRoot,
  type RootOptions,
} from "react-dom/client";

export const hydrate = async (
  resolver: () => RouterFactoryReturn<Promise<JSX.Element>>,
  root: HTMLElement,
  options?: HydrationOptions,
) => {
  const { component } = await resolver();
  hydrateRoot(root, component, options);
};

export const mount = async (
  resolver: () => RouterFactoryReturn<Promise<JSX.Element>>,
  root: HTMLElement,
  options?: RootOptions,
) => {
  const { component } = await resolver();
  createRoot(root, options).render(component);
};

export default clientRenderFactory();
