import { defineGenerator, type OpenAPIOptions } from "@kosmojs/lib";

import factory from "./factory";

export default defineGenerator<OpenAPIOptions, true>({
  meta: {
    name: "OpenAPI",
    resolveTypes: true,
  },
  factory,
});
