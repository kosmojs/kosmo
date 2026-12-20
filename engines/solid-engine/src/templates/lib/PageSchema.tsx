import {
  type RouteSectionProps,
  useLocation,
  useParams,
} from "@solidjs/router";
import { isServer } from "@solidjs/web";
import { parseSearchParams } from "kosmojs";
import { validatePage } from "kosmojs/pages";
import type { Component } from "solid-js";
import { Loading, Show } from "solid-js";

import { PageSchemaContext, useRouteDataSchema } from "./base";

/**
 * Provides the route's validation schema to page hooks.
 *
 * The schema source is owned by the page data handler;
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

    return (
      <Loading fallback={null}>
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

            return (
              <PageSchemaContext value={loaded}>
                <Page {...props} />
              </PageSchemaContext>
            );
          }}
        </Show>
      </Loading>
    );
  };
};
