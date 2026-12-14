import type { OpenAPIOptions } from "kosmojs";

import { defineEngine } from "@kosmojs/lib";

import factory from "./factory";

export default defineEngine<OpenAPIOptions, true>({
  meta: {
    name: "OpenAPI",
    resolveTypes: true,
  },
  factory,
});
