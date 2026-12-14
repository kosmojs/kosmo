import { createResource, Suspense } from "solid-js";
import { isServer } from "solid-js/web";
import { useCurrentMatches, useLocation, useParams } from "@solidjs/router";

import {
  type PageSchemaLoader,
  PageSchemaContext,
  parseSearchParams,
  unwrapPageSchema,
  validatePage,
} from "./base";

type PageInfo = {
  name?: string;
  schemaLoader?: PageSchemaLoader;
};

const leafInfo = () => {
  const matches = useCurrentMatches();

  return () => {
    return matches().at(-1)?.route.info as PageInfo | undefined;
  };
};

/**
 * Provides the leaf route's validation schema to page hooks.
 *
 * Validation belongs to the route loader, not to this wrapper:
 * the loader loads the schema, validates params/query, and then runs the page's own loader.
 * Nothing validated downstream is returned - the hooks only need the schema for coercion,
 * which this context supplies.
 *
 * The server needs one extra step; see the `isServer` branch below.
 * */
export const withPageSchema = (Page: any) => {
  return function PageWithSchema(props: any) {
    const info = leafInfo();
    const params = useParams();
    const location = useLocation();
    const load = info()?.schemaLoader;

    if (!load) {
      throw new Error(
        `Missing page validation schema loader for "${info()?.name ?? "unknown route"}"`,
      );
    }

    /**
     * Solid Router calls `preload` on the server but does not await it before rendering.
     * A rejected validation promise alone therefore cannot stop the server render.
     * The server loader has the schema imported statically and returns it synchronously,
     * so this is the only reliable point to validate before the page is created.
     *
     * On the client the loader's promise is observed by the route data gate (PageError),
     * so validation stays in the loader and this wrapper only provides the schema through context.
     * */
    if (isServer) {
      const loaded = load();

      if (loaded instanceof Promise) {
        throw new Error(
          `Page validation schema loader for "${info()?.name ?? "unknown route"}" must be synchronous on the server`,
        );
      }

      const schema = unwrapPageSchema(loaded);

      validatePage(schema, {
        params: { ...params },
        query: parseSearchParams(location.search),
      });

      return (
        <PageSchemaContext.Provider value={schema}>
          <Page {...props} />
        </PageSchemaContext.Provider>
      );
    }

    /**
     * Client: the loader already validated.
     * Load its schema asset only to put the schema in context,
     * so hooks can coerce synchronously during render.
     * Suspense holds the page back until that asset is available;
     * should load instantly from ESM cache, as asset already loaded by the loader.
     * */
    const [schema] = createResource(
      () => load,
      async (load) => {
        return unwrapPageSchema(await load());
      },
    );

    return (
      <Suspense fallback={null}>
        {schema() && (
          <PageSchemaContext.Provider value={schema()}>
            <Page {...props} />
          </PageSchemaContext.Provider>
        )}
      </Suspense>
    );
  };
};
