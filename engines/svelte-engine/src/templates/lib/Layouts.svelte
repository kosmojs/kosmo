<script lang="ts">
  /**
   * Folds [app, ...layouts] around the page component.
   *
   * The chain is walked with a recursive snippet and the page is rendered at the leaf.
   *
   * Layouts receive nothing but their `children` snippet.
   * Layouts are UI-only: route data is read from context via useRoute() and the getters of useParams()/useSearchParams();
   * loader data belongs to the page and is read with useLoaderData().
   *
   * On client-side navigation this component stays mounted and its props change.
   * A layout at the same depth in both routes is the same component,
   * so it stays mounted with its state; the page is keyed by the route object,
   * new on every navigation, so it mounts anew even when only the query changed -
   * a page reads its route once, at init.
   * */
  import { setRouteContext, type LayoutsProps } from "./base";
  import PageSchema from "./PageSchema.svelte";

  let { app, layouts, page, pageError, route }: LayoutsProps = $props();

  setRouteContext(() => route);

  const chain = $derived([app, ...layouts.toReversed()]);
</script>

{#snippet layer(index: number)}
  {#if index < chain.length}
    {const Layout = $derived(chain[index])}
    <Layout>
      {@render layer(index + 1)}
    </Layout>
  {:else}
    {#key route}
      <PageSchema Page={page} {pageError} schema={route.schema} />
    {/key}
  {/if}
{/snippet}

{@render layer(0)}
