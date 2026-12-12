import type { JSX } from "solid-js";

import { createErrorPageFactory } from "../base";

export * from "{{ createImport 'libPages' 'base' }}";

export const errorPageFactory = createErrorPageFactory<JSX.Element>();
