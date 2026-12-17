import {
  type RouteSectionProps,
  useLocation,
  useParams,
} from "@solidjs/router";
import type {
  MaybeLoader,
  PageRouteLoaderDefinition,
  PageValidationSchemas,
} from "kosmojs";
import { resolveModule } from "kosmojs/pages";
import {
  type Component,
  createMemo,
  createResource,
  createSignal,
  untrack,
} from "solid-js";
import { isServer } from "solid-js/web";

import {
  LoaderDataContext,
  loadRouteData,
  RouteDataErrorContext,
  RouteDataSchemaContext,
} from "./base";

type RouteSource = {
  routeId: string;
  params: Record<string, unknown>;
  pathname: string;
  search: string;
};

/**
 * Page route data handler shared by the error boundary and schema wrapper.
 *
 * Owns:
 * - the validation schema resource for hook coercion (PageSchema consumes it)
 * - the single loader-data resource for the route (useLoaderData consumes it)
 * - the reactive source that reruns the loader on same-route param/query changes
 * - the route data error accessor (PageError consumes it)
 * */
export const withPageData = (
  routeId: string,
  Page: Component<RouteSectionProps>,
  routeLoader: MaybeLoader<PageRouteLoaderDefinition>,
  schemaLoader: MaybeLoader<PageValidationSchemas>,
) => {
  return function PageDataProvider(props: RouteSectionProps) {
    const params = useParams();
    const location = useLocation();

    /**
     * On the server the schema is imported statically and resolved synchronously,
     * so a resource would serialize the schema's validator functions into hydration data -
     * keep it as a plain synchronous accessor there.
     * */
    const [schema] = isServer
      ? [
          () => {
            const loaded = resolveModule(schemaLoader);
            if (loaded instanceof Promise) {
              throw new Error(
                `Page validation schema loader for "${routeId}" must be synchronous on the server`,
              );
            }
            return loaded;
          },
        ]
      : createResource(
          () => schemaLoader,
          (loader: MaybeLoader<PageValidationSchemas>) => {
            return resolveModule(loader);
          },
          { name: `schema:${routeId}` },
        );

    const readSource = (): RouteSource => {
      return {
        routeId,
        params: { ...params },
        pathname: location.pathname,
        search: location.search,
      };
    };

    /**
     * Capture the initial source once without a side effect in the memo:
     * the memo's first computation returns this exact object,
     * later computations return the new source object for changed params/path/search.
     * */
    const initialSource = untrack(readSource);

    const source = createMemo<RouteSource, RouteSource | undefined>((prev) => {
      const next = readSource();
      return prev === undefined ? initialSource : next;
    }, undefined);

    const [dismissed, setDismissed] = createSignal(false);

    const [data] = createResource(
      source,
      (input) => {
        if (input === initialSource) {
          return props.data;
        }
        setDismissed(false);
        return loadRouteData(routeLoader, schemaLoader, {
          params: input.params,
          location: { search: input.search },
        });
      },
      { name: `loader:${routeId}` },
    );

    const errorState = {
      error: () => data.error,
      dismissed,
      dismiss: () => setDismissed(true),
    };

    return (
      <LoaderDataContext.Provider value={data}>
        <RouteDataErrorContext.Provider value={errorState}>
          <RouteDataSchemaContext.Provider
            value={schema as unknown as () => PageValidationSchemas | undefined}
          >
            <Page {...props} />
          </RouteDataSchemaContext.Provider>
        </RouteDataErrorContext.Provider>
      </LoaderDataContext.Provider>
    );
  };
};
