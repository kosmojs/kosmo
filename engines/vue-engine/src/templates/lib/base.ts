import type { PageValidationSchemas } from "kosmojs";

export type {
  PageRouteSerialized,
  PageValidationSchemas,
  RenderToStreamWrapper,
  RenderToStringWrapper,
  RoutePathMethods,
  RouterFactoryReturn,
  SSRRenderWrapper,
} from "kosmojs";
export { isOperationalError } from "kosmojs";
export {
  clientRenderFactory,
  coercePageData,
  createErrorPageFactory,
  createRouterFactory,
  serverRenderFactory,
  validatePage,
} from "kosmojs/pages";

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
