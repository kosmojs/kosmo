import { defineEngine } from "@kosmojs/lib";

import self from "../package.json" with { type: "json" };
import factory from "./factory";

export default defineEngine({
  meta: {
    name: "Svelte",
    slot: "frontend",
  },
  dependencies({ frontend }) {
    return {
      svelte: self.devDependencies.svelte,
      ...(frontend?.tanstack?.query
        ? {
            "@tanstack/svelte-query":
              self.devDependencies["@tanstack/svelte-query"],
          }
        : {}),
    };
  },
  factory,
});
