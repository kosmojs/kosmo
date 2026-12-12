import type { VNode } from "preact";

import { createErrorPageFactory } from "../base";

export * from "{{ createImport 'libPages' 'base' }}";

export const errorPageFactory = createErrorPageFactory<VNode>();
