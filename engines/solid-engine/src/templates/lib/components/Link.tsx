import type { JSX } from "@solidjs/web";
import { createMemo, omit } from "solid-js";

import {
  type NavigationTarget,
  pageRouteMap,
} from "{{ createImport 'libCore' }}";

type AnchorProps = JSX.AnchorHTMLAttributes<HTMLAnchorElement>;

export type LinkProps = Omit<AnchorProps, "href"> & {
  to: NavigationTarget;
  query?: Record<string | number, unknown>;
  children: JSX.Element;
};

export default function Link(props: LinkProps) {
  const href = createMemo(() => {
    const [key, ...params] = props.to;
    return pageRouteMap[key]?.path(params as never, props.query);
  });

  return (
    <a {...omit(props, "to", "query", "children")} href={href()}>
      {props.children}
    </a>
  );
}
