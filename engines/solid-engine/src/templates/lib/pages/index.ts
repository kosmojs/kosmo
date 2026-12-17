import { createErrorPageFactory } from "kosmojs/pages";
import type { JSX } from "solid-js";

export * from "{{ createImport 'libPages' 'base' }}";

export const errorPageFactory = createErrorPageFactory<JSX.Element>();
