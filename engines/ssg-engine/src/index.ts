import { defineEngine } from "@kosmojs/lib";

import factory from "./factory";

export default defineEngine({
  meta: {
    name: "SSG",
    slot: "ssg",
  },
  factory,
});
