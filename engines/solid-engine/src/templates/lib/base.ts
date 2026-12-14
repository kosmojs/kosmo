import type { RoutePreloadFuncArgs } from "@solidjs/router";
import type { PageValidationSchemas } from "kosmojs";
import { parseSearchParams } from "kosmojs";
import { validatePage } from "kosmojs/pages";
import { createContext, useContext } from "solid-js";

export type { PageValidationSchemas } from "kosmojs";

export type PageSchemaModule = {
  validationSchemas: PageValidationSchemas;
};

export type PageSchemaLoader = () =>
  | PageValidationSchemas
  | PageSchemaModule
  | Promise<PageValidationSchemas | PageSchemaModule>;

export const unwrapPageSchema = (
  value: PageValidationSchemas | PageSchemaModule,
): PageValidationSchemas => {
  return "validationSchemas" in value ? value.validationSchemas : value;
};

/**
 * The page's validation schema, provided by the page wrapper.
 * Hooks read it synchronously to coerce already-validated values.
 * Layouts get no provider, so their hooks see raw router values.
 * */
export const PageSchemaContext = createContext<
  PageValidationSchemas | undefined
>(undefined);

export const usePageSchema = () => {
  return useContext(PageSchemaContext);
};

export type {
  PageRouteSerialized,
  RenderToStreamWrapper,
  RenderToStringWrapper,
  RoutePathMethods,
  RouterFactoryReturn,
  SSRRenderWrapper,
} from "kosmojs";
export { isOperationalError, parseSearchParams } from "kosmojs";
export {
  clientRenderFactory,
  coercePageData,
  createErrorPageFactory,
  createRouterFactory,
  serverRenderFactory,
  validatePage,
} from "kosmojs/pages";

export type ComponentLoader = () => Promise<{
  preload?: (args: RoutePreloadFuncArgs) => unknown;
}>;

/**
 * Route-level `preload` for a page module.
 *
 * Solid Router calls it with `{ params, location, intent }`
 * when the route renders and, with link preloading, on hover or focus;
 * whatever it returns reaches the page as `props.data`.
 * It imports the page module, then runs the page's own `preload` export with those arguments -
 * so the data fetch starts ahead of the component, once the page chunk is in.
 * When the route has a page contract, it loads and validates the schema first.
 * */
export const preloadFactory = () => {
  return (
    componentLoader: ComponentLoader,
    schemaLoader?: PageSchemaLoader,
  ) => {
    return (args: RoutePreloadFuncArgs) => {
      const result = (async () => {
        /**
         * Load and validate the route contract before its preload runs,
         * so a page that rejects its params or query never starts the fetch.
         * The loader is dynamic on the client and resolves the static
         * server schema on SSR; unwrapPageSchema accepts either shape.
         * */
        if (schemaLoader) {
          const loaded = await schemaLoader();
          const schema = unwrapPageSchema(loaded);
          validatePage(schema, {
            params: { ...args.params },
            query: parseSearchParams(args.location.search),
          });
        }

        const component = await componentLoader();

        return typeof component.preload === "function" //
          ? component.preload(args)
          : undefined;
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
  };
};
