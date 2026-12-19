import { redirectCodes } from "../ssr/base";
import type {
  PageRedirectContext,
  PageRedirectDeclaration,
  PageRedirectResponse,
} from "../types";

/**
 * Run a page route's redirect declaration before validation.
 *
 * String declarations redirect with a 302;
 * function declarations receive the route's raw params and query
 * and redirect by throwing a Response.
 * */
export const maybeRedirect = async (
  redirect: PageRedirectDeclaration | undefined,
  context: PageRedirectContext,
): Promise<void> => {
  if (!redirect) {
    return;
  }

  if (typeof redirect === "string") {
    throw new Response(null, {
      status: 302,
      headers: { Location: redirect },
    });
  }

  await redirect(context);
};

export const getRedirectResponse = (
  error: unknown,
): PageRedirectResponse | undefined => {
  if (error instanceof Response === false) {
    return undefined;
  }

  const location = error.headers.get("Location");

  if (!location || !redirectCodes.includes(error.status)) {
    return undefined;
  }

  return { location, status: error.status };
};
