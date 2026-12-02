import type { JSX } from "react";

import { createErrorPageFactory } from "@kosmojs/core";

export * from "{{ createImport 'lib' 'pages:base' }}";

export const errorPageFactory = createErrorPageFactory<JSX.Element>();
