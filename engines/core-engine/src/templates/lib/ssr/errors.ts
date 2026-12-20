import { createRouteErrors } from "kosmojs/ssr";

/**
 * This folder's route errors, recorded per server render.
 * Served to the SSR graph through `virtual:kosmo/ssr-errors`; the client graph gets no-ops.
 * */
export const routeErrors = createRouteErrors();

export const {
  //
  reportRouteError,
  reportHandledError,
  reportRecoveredError,
} = routeErrors;
