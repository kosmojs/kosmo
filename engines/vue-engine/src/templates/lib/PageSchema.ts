import { type InjectionKey, inject, provide } from "vue";

import type { PageValidationSchemas } from "./base";

type PageSchemaContextValue = {
  name: string;
  schema: PageValidationSchemas | undefined;
};

const PageSchemaKey: InjectionKey<PageSchemaContextValue> = Symbol(
  // unique per module
  "kosmo-page-schema",
);

/**
 * The page wrapper provides the schema it validated through.
 * A layout has no page schema and provides nothing,
 * so the hooks fall back to the router's raw values there.
 * */
export const providePageSchema = (value: PageSchemaContextValue) => {
  provide(PageSchemaKey, value);
};

export const usePageSchema = () => {
  return inject(PageSchemaKey, undefined);
};
