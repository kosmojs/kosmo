import { HTTPError, ValidationError } from "{{ createImport 'libApi' }}";
import { errorHandlerFactory } from "{{ createImport 'libApi' 'factory' }}";

export default errorHandlerFactory(async (error, ctx) => {
  const [status, message = "Unknown error occurred"] =
    error instanceof HTTPError
      ? [error.status, error.message]
      : error instanceof ValidationError
        ? [400, `${error.target}: ${error.errorMessage}`]
        : [error.statusCode || 500, error.message];

  const accept = ctx.req.headers.get("accept");

  return accept?.includes("application/json")
    ? new Response(JSON.stringify({ error: message }), {
        status,
        headers: { "Content-Type": "application/json" },
      })
    : new Response(message, {
        status,
        headers: { "Content-Type": "text/plain" },
      });
});
