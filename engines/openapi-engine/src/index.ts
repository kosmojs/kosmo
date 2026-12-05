import { defineEngine, type OpenAPIOptions } from "@kosmojs/lib";

import factory from "./factory";

export default defineEngine<OpenAPIOptions, true>({
  meta: {
    name: "OpenAPI",
    resolveTypes: true,
  },
  factory,
});
