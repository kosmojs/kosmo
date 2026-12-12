import type { JSX } from "react";

import { createErrorPageFactory } from "../base";

export * from "{{ createImport 'libPages' 'base' }}";

export const errorPageFactory = createErrorPageFactory<JSX.Element>();
