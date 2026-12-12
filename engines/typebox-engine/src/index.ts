import type { TypeboxOptions } from "@kosmojs/core";
import { defineEngine } from "@kosmojs/lib";

import factory from "./factory";

export default defineEngine<TypeboxOptions>({
  meta: {
    name: "TypeBox",
    resolveTypes: true,
  },
  factory,
});
