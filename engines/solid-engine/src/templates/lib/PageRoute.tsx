import { reportHandledError } from "virtual:kosmo/ssr-errors";
import {
  type RouteSectionProps,
  useLocation,
  useParams,
} from "@solidjs/router";
import { isServer } from "@solidjs/web";
import {
  HTTPError,
  isOperationalError,
  type MaybeLoader,
  type PageAssets,
  type PageValidationSchemas,
  parseSearchParams,
} from "kosmojs";
import { resolveModule, validatePage } from "kosmojs/pages";
import {
  type Accessor,
  type Component,
  createMemo,
  Errored,
  Loading,
  Show,
  untrack,
} from "solid-js";

import { loadRouteData, PageDataContext } from "./base";

import { errorPages } from "{{ createImport 'libPages' 'errors' }}";
import RootErrorPage from "{{ createImport 'pages' 'error.tsx' }}";

type RouteSource = {
  routeId: string;
  params: Record<string, unknown>;
  pathname: string;
  search: string;
};

/**
 * Observes the isolated route data promise
 * so a loader rejection reaches the route's error file
 * even when the page component never reads `useLoaderData`.
 * */
const DataProbe = (props: { data: Accessor<unknown> }) => {
  return <>{props.data() === undefined ? null : null}</>;
};

type CreatePageRouteOptions = {
  routeId?: string | undefined;
  errorKey: string;
  Page: Component<RouteSectionProps> & {
    preload?: Function | undefined;
  };
  assetsLoader?: MaybeLoader<PageAssets> | undefined;
};

/**
 * The single wrapper around a Solid page or layout route.
 *
 * Owns, in one component and one explicit order:
 * - the page error boundary (`<Errored>`);
 * - the isolated loader-error probe for page routes;
 * - the validation schema source and the page data source;
 * - the schema gate that validates on the server before rendering the page.
 *
 * Page chunk, schema and loader suspension all propagate
 * to the nearest user-owned `<Loading>` boundary;
 * only the invisible probe has its own boundary,
 * over a separate reactive node derived from the same loader promise.
 * */
export const createPageRoute = ({
  routeId,
  errorKey,
  Page,
  assetsLoader,
}: CreatePageRouteOptions) => {
  /**
   * Forward the lazy page component's preload hook
   * so Solid Router's link preloading warms the page chunk,
   * not just the route data.
   * */
  const preload = Page.preload;

  function PageRoute(props: RouteSectionProps) {
    const params = useParams();
    const location = useLocation();

    const fallback = (error: unknown, reset: () => void) => {
      // biome-ignore lint/suspicious/noExplicitAny: error pages are user components with framework-specific props
      const ErrorPage = (errorPages[errorKey] ?? RootErrorPage) as any;

      const kind = isOperationalError(error);

      if (!kind) {
        throw error;
      }

      reportHandledError(error);

      return (
        <ErrorPage
          kind={kind}
          error={error}
          reset={reset}
          params={params}
          query={parseSearchParams(location.search)}
        />
      );
    };

    if (!assetsLoader) {
      return (
        <Errored fallback={(error, reset) => fallback(error(), reset)}>
          <Page {...props} />
        </Errored>
      );
    }

    const routeKey = routeId ?? "route";

    /**
     * On the server the schema is imported statically and resolved synchronously.
     * Keep it as a plain synchronous accessor there
     * so validator functions are not serialized into hydration data.
     * */
    const schema = createMemo<PageValidationSchemas>(
      () => {
        const loaded = resolveModule(assetsLoader);

        if (loaded instanceof Promise) {
          if (isServer) {
            throw new Error(
              `Page assets loader for "${routeKey}" must be synchronous on the server`,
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
        routeId: routeKey,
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

    /**
     * The loader promise is requested once per source change.
     * `data` and `probe` are independent reactive nodes over that same promise:
     * the page reads `data`, while the error probe reads `probe`.
     * Keeping the probe on its own source lets the error boundary observe rejections
     * without owning the page's pending state.
     * */
    const request = createMemo<{ promise: unknown }>(() => {
      const input = source();
      return {
        promise:
          input === initialSource
            ? props.data
            : loadRouteData(assetsLoader, {
                params: input.params,
                location: { search: input.search },
              }),
      };
    });

    const data = createMemo(() => request().promise) as Accessor<unknown>;
    const probe = createMemo(() => request().promise) as Accessor<unknown>;

    const context = {
      data,
      schema: schema as Accessor<PageValidationSchemas | undefined>,
    };

    return (
      <Errored fallback={(error, reset) => fallback(error(), reset)}>
        <Loading fallback={null}>
          <DataProbe data={probe} />
        </Loading>
        <PageDataContext value={context}>
          <Show when={schema()} keyed fallback={null}>
            {(loaded) => {
              if (isServer) {
                if (!loaded) {
                  throw new Error("Page validation schema is missing");
                }

                validatePage(loaded, {
                  params: { ...params },
                  query: parseSearchParams(location.search),
                });
              }

              return <Page {...props} />;
            }}
          </Show>
        </PageDataContext>
      </Errored>
    );
  }

  return preload
    ? Object.assign(PageRoute, {
        preload: () => preload.call(Page),
      })
    : PageRoute;
};

/**
 * The catch-all route: renders the root `pages/error.*` with a synthetic 404.
 * */
const emptyProps = {};

export const NotFound = () => {
  return (
    <RootErrorPage
      kind="http"
      error={new HTTPError([404, "Not Found"])}
      params={emptyProps}
      query={emptyProps}
    />
  );
};
