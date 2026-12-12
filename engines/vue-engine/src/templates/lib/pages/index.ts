import type { VNode } from "vue";

import { createErrorPageFactory } from "../base";

export * from "{{ createImport 'libPages' 'base' }}";

export const errorPageFactory = createErrorPageFactory<VNode>();
