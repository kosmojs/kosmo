<script setup lang="ts">
import type { PageErrorProps } from "@kosmojs/core";

const props = defineProps<PageErrorProps>();
</script>

<template>
  <main>
    <h1>Something went wrong</h1>
    <p v-text="props.error.message || 'Unknown error occurred'"></p>
    <button v-if="props.reset" type="button" @click="props.reset">
      Try again
    </button>
  </main>
</template>
