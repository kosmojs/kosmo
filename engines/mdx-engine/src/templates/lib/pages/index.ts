import { createErrorPageFactory } from "kosmojs/pages";
import type { VNode } from "preact";

export * from "{{ createImport 'libPages' 'base' }}";

export const errorPageFactory = createErrorPageFactory<VNode>();
