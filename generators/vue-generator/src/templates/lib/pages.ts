import type { VNode } from "vue";

import { createErrorPageFactory } from "@kosmojs/core";

export * from "{{ createImport 'lib' 'pages:base' }}";

export const errorPageFactory = createErrorPageFactory<VNode>();
