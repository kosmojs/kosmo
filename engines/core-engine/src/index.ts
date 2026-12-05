import { defineEngine } from "@kosmojs/lib";

import factory from "./factory";

/**
 * Generates stub files required by various engines.
 * Ensures cross-engine dependencies remain resolvable
 * even if specialized engines supposed to generate these files are not installed.
 * */
export default defineEngine({
  meta: {
    name: "Core",
  },
  factory,
});
