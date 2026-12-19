import type { MaybeLoader, PageAssets, PageValidationSchemas } from "kosmojs";
import { resolveModule } from "kosmojs/pages";
import {
  type ComponentProps,
  type ComponentType,
  createContext,
  Suspense,
  use,
  useContext,
  useState,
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

type PageSchemaProviderProps = {
  Page: PageComponent;
  name: string;
  load: MaybeLoader<PageAssets>;
  pageProps: PageProps;
};

const PageSchemaProvider = ({
  Page,
  name,
  load,
  pageProps,
}: PageSchemaProviderProps) => {
  /**
   * The schema loader is called once per mount:
   * the server loader returns it synchronously,
   * while the client loader returns the per-route asset import.
   * No cross-route cache is kept; the dynamic import itself is cached by ESM.
   * */
  const [loaded] = useState(() => resolveModule(load));

  if (loaded instanceof Promise) {
    return (
      <Suspense fallback={null}>
        <PageSchemaAsync
          Page={Page}
          name={name}
          pageProps={pageProps}
          promise={loaded}
        />
      </Suspense>
    );
  }

  return (
    <Suspense fallback={null}>
      <PageSchemaValue
        Page={Page}
        name={name}
        pageProps={pageProps}
        schema={loaded.validationSchemas}
      />
    </Suspense>
  );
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
 * */
export const withPageSchema = (
  name: string,
  Page: PageComponent,
  load: MaybeLoader<PageAssets>,
): ComponentType<PageProps> => {
  return function PageWithSchema(props: PageProps) {
    return (
      <PageSchemaProvider
        Page={Page}
        name={name}
        load={load}
        pageProps={props}
      />
    );
  };
};
