import type { NavigationTarget } from "{{ createImport 'libCore' }}";

export type LinkProps<T extends NavigationTarget = NavigationTarget> = {
  to: T;
  query?: Record<string | number, unknown>;
  replace?: boolean;
  activeClass?: string;
  exactActiveClass?: string;
};

export { default } from "./Link.vue";
