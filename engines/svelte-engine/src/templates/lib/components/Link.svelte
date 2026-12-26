<script lang="ts">
  import type { Snippet } from "svelte";
  import type { HTMLAnchorAttributes } from "svelte/elements";

  import { pageRouteMap, type NavigationTarget } from "{{ createImport 'libCore' }}";

  type Props = Omit<HTMLAnchorAttributes, "href"> & {
    to: NavigationTarget;
    query?: Record<string | number, unknown>;
    children?: Snippet;
  };

  let { to, query, children, ...rest }: Props = $props();

  const href = $derived.by(() => {
    const [key, ...params] = to;
    return pageRouteMap[key]?.path(params as never, query);
  });
</script>

<a {href} {...rest}>{@render children?.()}</a>
