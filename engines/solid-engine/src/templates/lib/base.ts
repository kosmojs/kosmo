import type { RoutePreloadFuncArgs } from "@solidjs/router";

import { parseSearchParams } from "@kosmojs/core";
import { validatePage } from "@kosmojs/core/pages";

import { validationSchemas } from "{{ createImport 'lib' 'pages:schemas' }}";

export type {
  PageRouteSerialized,
  PageValidationSchemas,
  RenderToStreamWrapper,
  RenderToStringWrapper,
  RoutePathMethods,
  RouterFactoryReturn,
  SSRRenderWrapper,
} from "@kosmojs/core";
export { parseSearchParams } from "@kosmojs/core";
export { isOperationalError } from "@kosmojs/core/errors";
export {
  clientRenderFactory,
  createErrorPageFactory,
  createRouterFactory,
  serverRenderFactory,
  validatePage,
} from "@kosmojs/core/pages";

export type ComponentLoader = () => Promise<{
  preload?: (args: RoutePreloadFuncArgs) => unknown;
}>;

/**
 * Route-level `preload` for a page module.
 *
 * Solid Router calls it with `{ params, location, intent }`
 * when the route renders and, with link preloading, on hover or focus;
 * whatever it returns reaches the page as `props.data`.
 * It imports the page module, then runs the page's own `preload` export
 * with those arguments - so the data fetch starts ahead of the component,
 * once the page chunk is in.
 * */
export const loaderFactory = (opt?: { withPreload?: boolean }) => {
  return (
    name: string,
    validate: boolean,
    componentLoader: ComponentLoader,
  ) => {
    const preload = (args: RoutePreloadFuncArgs) => {
      const result = (async () => {
        /**
         * Validate the route contract before its preload runs,
         * so a page that rejects its params or query never starts the fetch.
         * The error still renders through the page guard:
         * same inputs, same `ValidationError`, synchronously during render.
         * */
        if (validate) {
          validatePage(validationSchemas[name], {
            params: { ...args.params },
            query: parseSearchParams(args.location.search),
          });
        }

        const { preload } = await componentLoader();
        return typeof preload === "function" ? preload(args) : undefined;
      })();

      /**
       * Solid Router stores the returned promise as the route's `data`
       * but only observes it when the page reads it.
       * A page that never reads `data` leaves a rejection unhandled - fatal to the SSR process.
       * Pre-observing keeps the rejection from escaping here
       * while the promise keeps rejecting for consumers that do read it (`createAsync`, ...).
       * */
      result.catch(() => {});

      return result;
    };
    return opt?.withPreload ? { preload } : {};
  };
};
