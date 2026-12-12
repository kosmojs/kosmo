import type { Component } from "svelte";

import { createErrorPageFactory } from "../base";

export * from "{{ createImport 'libPages' 'base' }}";

export const errorPageFactory = createErrorPageFactory<Component>();
