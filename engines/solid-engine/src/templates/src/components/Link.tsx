import type { JSX } from "@solidjs/web";
import { omit } from "solid-js";

import { pageRouteMap, type NavigationTarget } from "{{ createImport 'libCore' }}";

type AnchorProps = JSX.AnchorHTMLAttributes<HTMLAnchorElement>;

export default function Link(
  props: Omit<AnchorProps, "href"> & {
    to: NavigationTarget;
    query?: Record<string | number, unknown>;
    children: JSX.Element;
  },
) {
  const href = () => {
    const [key, ...params] = props.to;
    return pageRouteMap[key]?.path(params as never, props.query);
  };

  return (
    <a {...omit(props, "to", "query", "children")} href={href()}>
      {props.children}
    </a>
  );
}
