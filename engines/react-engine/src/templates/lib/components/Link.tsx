import type { ReactNode } from "react";
import {
  Link as RouterLink,
  type LinkProps as RouterLinkProps,
} from "react-router";

import {
  type NavigationTarget,
  pageRouteMap,
} from "{{ createImport 'libCore' }}";

export type LinkProps = Omit<RouterLinkProps, "to"> & {
  to: NavigationTarget;
  query?: Record<string | number, unknown>;
  children: ReactNode;
};

export default function Link(props: LinkProps) {
  const { to, query, children, ...restProps } = props;

  const [key, ...params] = to;
  const href = pageRouteMap[key]?.path(params as never, query, {
    prefix: false,
  });

  return (
    <RouterLink {...restProps} to={href}>
      {children}
    </RouterLink>
  );
}
