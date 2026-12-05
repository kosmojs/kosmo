import type { JSX } from "react";

import { createErrorPageFactory } from "./base";

export * from "{{ createImport 'lib' 'pages:base' }}";

export const errorPageFactory = createErrorPageFactory<JSX.Element>();
