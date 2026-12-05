<script lang="ts">
  import type { PageErrorProps } from "@kosmojs/core";

  let { error, reset }: PageErrorProps = $props();

  const message = $derived(error.message || "Unknown error occurred");
</script>

<main>
  <h1>Something went wrong</h1>
  <p>{message}</p>
  {#if reset}
    <button type="button" onclick={reset}>Try again</button>
  {/if}
</main>
