import { createErrorPageFactory } from "kosmojs/pages";
import type { JSX } from "react";

export * from "{{ createImport 'libPages' 'base' }}";

export const errorPageFactory = createErrorPageFactory<JSX.Element>();
