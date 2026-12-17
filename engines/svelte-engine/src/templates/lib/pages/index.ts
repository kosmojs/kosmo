import { createErrorPageFactory } from "kosmojs/pages";
import type { Component } from "svelte";

export * from "{{ createImport 'libPages' 'base' }}";

export const errorPageFactory = createErrorPageFactory<Component>();
