<script lang="ts">
  import type { PageErrorProps, PageValidationSchemas } from "kosmojs";
  import { setContext } from "svelte";

  import { type AnyComponent, PAGE_SCHEMA_KEY } from "./base";

  /**
   * Wraps the page only - layouts live above it, so they never see this context.
   * The router has already validated the schema before the page renders.
   * */
  let {
    Page,
    pageError,
    schema,
  }: {
    Page: AnyComponent;
    pageError?: PageErrorProps | undefined;
    schema?: PageValidationSchemas | undefined;
  } = $props();

  setContext(PAGE_SCHEMA_KEY, () => schema);
</script>

<Page {...(pageError ?? {})} />
