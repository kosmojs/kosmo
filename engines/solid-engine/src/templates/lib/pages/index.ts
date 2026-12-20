import type { JSX } from "@solidjs/web";
import { createErrorPageFactory } from "kosmojs/pages";

export * from "{{ createImport 'libPages' 'base' }}";

export const errorPageFactory = createErrorPageFactory<JSX.Element>();
