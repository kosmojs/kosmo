import { defineEngine } from "@kosmojs/lib";

import self from "../package.json" with { type: "json" };
import factory from "./factory";

export default defineEngine({
  meta: {
    name: "SolidJS",
    slot: "frontend",
    jsx: "preserve",
    jsxImportSource: "@solidjs/web",
  },
  dependencies({ frontend }) {
    return {
      "solid-js": self.devDependencies["solid-js"],
      "@solidjs/web": self.devDependencies["@solidjs/web"],
      "@solidjs/router": self.devDependencies["@solidjs/router"],
      ...(frontend?.tanstack?.query
        ? {
            "@tanstack/solid-query":
              self.devDependencies["@tanstack/solid-query"],
          }
        : {}),
    };
  },
  factory,
});
