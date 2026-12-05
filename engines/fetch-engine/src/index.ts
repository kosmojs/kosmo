import { defineEngine } from "@kosmojs/lib";

import factory from "./factory";

export default defineEngine({
  meta: {
    name: "Fetch",
    slot: "fetch",
  },
  factory,
});
