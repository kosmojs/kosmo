import { h, type JSX } from "preact";

import {
  type NavigationTarget,
  pageRouteMap,
} from "{{ createImport 'libCore' }}";

export type LinkProps = Omit<h.JSX.IntrinsicElements["a"], "href"> & {
  to: NavigationTarget;
  query?: Record<string | number, unknown>;
};

export default function Link(props: LinkProps): JSX.Element {
  const { to, query, children, ...restProps } = props;

  const [key, ...params] = to;
  const href = pageRouteMap[key]?.path(params as never, query);

  return h("a", { ...restProps, href }, children);
}
