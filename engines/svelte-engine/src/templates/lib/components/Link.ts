import type { Snippet } from "svelte";
import type { HTMLAnchorAttributes } from "svelte/elements";

import type { NavigationTarget } from "{{ createImport 'libCore' }}";

export type LinkProps = Omit<HTMLAnchorAttributes, "href"> & {
  to: NavigationTarget;
  query?: Record<string | number, unknown>;
  children?: Snippet;
};

export { default } from "./Link.svelte";
