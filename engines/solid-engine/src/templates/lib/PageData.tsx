import {
  type RouteSectionProps,
  useLocation,
  useParams,
} from "@solidjs/router";
import { isServer } from "@solidjs/web";
import type { MaybeLoader, PageAssets, PageValidationSchemas } from "kosmojs";
import { resolveModule } from "kosmojs/pages";
import { type Accessor, type Component, createMemo, untrack } from "solid-js";

import {
  LoaderDataContext,
  loadRouteData,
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
 * - the validation schema source for hook coercion (PageSchema consumes it)
 * - the single loader-data source for the route (useLoaderData consumes it)
 * - the reactive source that reruns the loader on same-route param/query changes
 * */
export const withPageData = (
  routeId: string,
  Page: Component<RouteSectionProps>,
  assetsLoader: MaybeLoader<PageAssets>,
) => {
  return function PageDataProvider(props: RouteSectionProps) {
    const params = useParams();
    const location = useLocation();

    /**
     * On the server the schema is imported statically and resolved synchronously.
     * Keep it as a plain synchronous accessor there so validator functions are
     * not serialized into hydration data.
     * */
    const schema = createMemo<PageValidationSchemas>(
      () => {
        const loaded = resolveModule(assetsLoader);

        if (loaded instanceof Promise) {
          if (isServer) {
            throw new Error(
              `Page assets loader for "${routeId}" must be synchronous on the server`,
            );
          }
          return loaded.then((assets) => {
            return assets.validationSchemas;
          }) as never;
        }

        return loaded.validationSchemas;
      },
      { transparent: true },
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
    let initial = true;

    const source = createMemo<RouteSource>(() => {
      const next = readSource();
      if (initial) {
        initial = false;
        return initialSource;
      }
      return next;
    });

    const data = createMemo(() => {
      const input = source();
      if (input === initialSource) {
        return props.data;
      }
      return loadRouteData(assetsLoader, {
        params: input.params,
        location: { search: input.search },
      });
    });

    return (
      <LoaderDataContext value={data}>
        <RouteDataSchemaContext
          value={schema as Accessor<PageValidationSchemas | undefined>}
        >
          <Page {...props} />
        </RouteDataSchemaContext>
      </LoaderDataContext>
    );
  };
};
