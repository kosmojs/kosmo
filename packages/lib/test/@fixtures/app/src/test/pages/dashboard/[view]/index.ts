import { defineRoute } from "_/pages";

type ViewData = {
  count: number;
};

export default defineRoute<"dashboard/[view]", [string], {}, ViewData>({});
