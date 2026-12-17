import { createErrorPageFactory } from "kosmojs/pages";
import type { VNode } from "vue";

export * from "{{ createImport 'libPages' 'base' }}";

export const errorPageFactory = createErrorPageFactory<VNode>();
