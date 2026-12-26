import {
  type LinkProps as RouterLinkProps,
  Link as RouterLink,
} from "react-router";
import type { ReactNode } from "react";

import { pageRouteMap, type NavigationTarget } from "{{ createImport 'libCore' }}";

export default function Link(
  props: Omit<RouterLinkProps, "to"> & {
    to: NavigationTarget;
    query?: Record<string | number, unknown>;
    children: ReactNode;
  },
) {
  const { to, query, children, ...restProps } = props;

  const href = () => {
    const [key, ...params] = to;
    return pageRouteMap[key]?.path(params as never, query, { prefix: false });
  };

  return (
    <RouterLink {...restProps} to={href()}>
      {children}
    </RouterLink>
  );
}
