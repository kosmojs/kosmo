<script setup lang="ts" generic="T extends LinkProps['to']">
import LinkComponent, { type LinkProps } from "{{ createImport 'lib' 'components/Link' }}";

/**
 * Your app's Link wrapper. Add classes, styles, or defaults here;
 * route resolution and framework wiring live in the engine-owned LinkComponent.
 * */
const props = defineProps<LinkProps<T>>();
</script>

<template>
  <LinkComponent v-bind="props as LinkProps<T>">
    <slot />
  </LinkComponent>
</template>
