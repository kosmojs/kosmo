import { defineEngine } from "@kosmojs/lib";

import self from "../package.json" with { type: "json" };
import factory from "./factory";

export default defineEngine({
  meta: {
    name: "H3",
    slot: "backend",
  },
  dependencies: {
    h3: self.devDependencies.h3,
  },
  factory,
});
