import type { SSROptions } from "kosmojs";

import { defineEngine } from "@kosmojs/lib";

import factory from "./factory";

export default defineEngine<SSROptions>({
  meta: {
    name: "SSR",
    slot: "ssr",
  },
  factory,
});
