import { defineRoute } from "{{ createImport 'libApi' }}";

export default defineRoute<"{{route.name}}">(({ GET }) => [
  GET(async (ctx) => {
    return ctx.text("{{route.name}} route starts here - replace this response with real logic.");
  }),
]);
