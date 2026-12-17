import type { RouterFactoryReturn } from "kosmojs";
import { clientRenderFactory } from "kosmojs/pages";
import type { App } from "vue";

export const hydrate = async (
  resolver: () => RouterFactoryReturn<Promise<App>>,
  root: HTMLElement,
) => {
  const { component } = await resolver();
  component.mount(root, true);
};

export const mount = async (
  resolver: () => RouterFactoryReturn<Promise<App>>,
  root: HTMLElement,
) => {
  const { component } = await resolver();
  component.mount(root);
};

export default clientRenderFactory();
