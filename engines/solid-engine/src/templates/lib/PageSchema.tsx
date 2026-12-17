import {
  type RouteSectionProps,
  useLocation,
  useParams,
} from "@solidjs/router";
import { parseSearchParams } from "kosmojs";
import { validatePage } from "kosmojs/pages";
import { type Component, Show, Suspense } from "solid-js";
import { isServer } from "solid-js/web";

import { PageSchemaContext, useRouteDataSchema } from "./base";

/**
 * Provides the route's validation schema to page hooks.
 *
 * The schema resource is owned by the page data handler;
 * this wrapper validates it on the server before the page is created
 * and provides the schema context the hooks use for coercion.
 * */
export const withPageSchema = (Page: Component<RouteSectionProps>) => {
  return function PageWithSchema(props: RouteSectionProps) {
    const params = useParams();
    const location = useLocation();
    const schema = useRouteDataSchema();

    if (!schema) {
      throw new Error("withPageSchema must be used inside withPageData");
    }

    if (isServer) {
      const loaded = schema();

      if (!loaded) {
        throw new Error("Page validation schema is missing");
      }

      validatePage(loaded, {
        params: { ...params },
        query: parseSearchParams(location.search),
      });

      return (
        <PageSchemaContext.Provider value={loaded}>
          <Page {...props} />
        </PageSchemaContext.Provider>
      );
    }

    return (
      <Suspense fallback={null}>
        <Show when={schema()} fallback={null}>
          {(loaded) => (
            <PageSchemaContext.Provider value={loaded()}>
              <Page {...props} />
            </PageSchemaContext.Provider>
          )}
        </Show>
      </Suspense>
    );
  };
};
