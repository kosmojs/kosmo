import { defineEngine } from "@kosmojs/lib";

import self from "../package.json" with { type: "json" };
import factory from "./factory";

export default defineEngine({
  meta: {
    name: "Vitest",
    slot: "test",
  },
  devDependencies: {
    vitest: self.devDependencies.vitest,
  },
  factory,
});
