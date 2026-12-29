import type { MaybeLoader, PageAssets, PageValidationSchemas } from "kosmojs";
import { resolveModule } from "kosmojs/pages";
import {
  type ComponentProps,
  type ComponentType,
  createContext,
  use,
  useContext,
} from "react";

type PageComponent = ComponentType<Record<string, unknown>>;
type PageProps = ComponentProps<PageComponent>;

type PageSchemaContextValue = {
  name: string;
  schema: PageValidationSchemas | undefined;
};

/**
 * The page's validation schema, provided by the page wrapper.
 * Hooks read it to coerce already-validated values.
 * Layouts get no provider, so their hooks see raw router values.
 * */
const PageSchemaContext = createContext<PageSchemaContextValue | undefined>(
  undefined,
);

export const usePageSchema = () => {
  return useContext(PageSchemaContext);
};

type PageSchemaValueProps = {
  Page: PageComponent;
  name: string;
  schema: PageValidationSchemas | undefined;
  pageProps: PageProps;
};

const PageSchemaValue = ({
  Page,
  name,
  schema,
  pageProps,
}: PageSchemaValueProps) => {
  const value = { name, schema };

  return (
    <PageSchemaContext.Provider value={value}>
      <Page {...pageProps} />
    </PageSchemaContext.Provider>
  );
};

type PageSchemaAsyncProps = Omit<PageSchemaValueProps, "schema"> & {
  promise: Promise<PageAssets>;
};

const PageSchemaAsync = ({ promise, ...props }: PageSchemaAsyncProps) => {
  const assets = use(promise);
  return <PageSchemaValue {...props} schema={assets.validationSchemas} />;
};

/**
 * Provides the leaf page's schema to hooks through context.
 *
 * Validation belongs to the route loader:
 * it loads the schema, validates params/query, and only then runs the page's own loader.
 * The loader returns no validated data - this wrapper only makes the schema available
 * for coercion inside the page.
 * Only page routes are wrapped; a layout renders its raw component
 * and keeps the router's raw params and query.
 *
 * Neither branch adds its own Suspense:
 * schema and page-chunk suspension propagates to the nearest user `<Suspense>` boundary,
 * or to the root app-level Suspense boundary when the app provides none.
 * */
export const withPageSchema = (
  name: string,
  Page: PageComponent,
  load: MaybeLoader<PageAssets>,
): ComponentType<PageProps> => {
  /**
   * Cached per route: when this component suspends to a Suspense boundary,
   * React retries it from scratch, so the promise must be the same one
   * or every retry would create a fresh pending import.
   * The import starts only when the route first renders, not at route-table creation.
   * */
  let loaded: PageAssets | Promise<PageAssets> | undefined;

  const loadAssets = () => {
    if (loaded !== undefined) {
      return loaded;
    }

    const result = resolveModule(load);

    if (result instanceof Promise) {
      const pending = result.then(
        (assets) => {
          loaded = assets;
          return assets;
        },
        (error) => {
          loaded = undefined;
          throw error;
        },
      );
      loaded = pending;
      return pending;
    }

    loaded = result;
    return result;
  };

  return function PageWithSchema(props: PageProps) {
    const assets = loadAssets();

    if (assets instanceof Promise) {
      return (
        <PageSchemaAsync
          Page={Page}
          name={name}
          pageProps={props}
          promise={assets}
        />
      );
    }

    return (
      <PageSchemaValue
        Page={Page}
        name={name}
        pageProps={props}
        schema={assets.validationSchemas}
      />
    );
  };
};
