import type { Component } from "svelte";

import { createErrorPageFactory } from "@kosmojs/core";

export * from "{{ createImport 'lib' 'pages:base' }}";

export const errorPageFactory = createErrorPageFactory<Component>();
