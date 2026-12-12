import type { SSROptions } from "@kosmojs/core";
import { defineEngine } from "@kosmojs/lib";

import factory from "./factory";

export default defineEngine<SSROptions>({
  meta: {
    name: "SSR",
    slot: "ssr",
  },
  factory,
});
