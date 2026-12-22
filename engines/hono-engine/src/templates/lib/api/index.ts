import type { Context, Next } from "hono";
import type { ValidationDefmap, ValidationOptmap } from "kosmojs";
import {
  use as createUse,
  type DefaultUseSlots,
  type ExtendContext,
  type HandlerDefinition,
  type HTTPMethod,
  type MiddlewareDefinition,
  type RouteDefinitionItem,
  type UseOptions,
} from "kosmojs/api";

import type { BodyparserOptions } from "./parsers";

import type { RouteMap } from "{{ createImport 'libApi' 'routes' }}";

export { HTTPError, ValidationError } from "kosmojs";

export interface DefaultVariables {}
export interface DefaultBindings {}
export interface UseSlots extends DefaultUseSlots {}

type ExtractJsonBody<R> = R extends [
  number,
  `${string}json${string}`,
  infer Body,
]
  ? Body
  : never;

type ExtractJsonStatus<R> = R extends [
  infer S extends number,
  `${string}json${string}`,
  ...unknown[],
]
  ? S extends 300 | 301 | 302 | 303 | 304 | 307 | 308
    ? never
    : S
  : never;

type BaseContext<VariablesT, BindingsT> = Context<{
  Bindings: DefaultBindings & BindingsT;
  Variables: DefaultVariables & VariablesT;
}>;

type ResponseJsonOverride<
  Ctx extends { json: unknown },
  VDefs extends ValidationDefmap,
> = [ExtractJsonBody<VDefs["response"]>] extends [never]
  ? Pick<Ctx, "json">
  : {
      json: (
        body: ExtractJsonBody<VDefs["response"]>,
        status?: ExtractJsonStatus<VDefs["response"]>,
        headers?: Record<string, string | string[]>,
      ) => Response;
    };

export type ParameterizedContext<
  ParamsT,
  VariablesT,
  BindingsT,
  VDefs extends ValidationDefmap = {},
  VOpts extends ValidationOptmap = {},
> = Omit<BaseContext<VariablesT, BindingsT>, "json"> &
  ExtendContext<ParamsT, VDefs, VOpts, BodyparserOptions> &
  ResponseJsonOverride<BaseContext<VariablesT, BindingsT>, VDefs>;

export type ParameterizedMiddleware<
  ParamsT = Record<string, string>,
  VariablesT = Record<string, unknown>,
  BindingsT = Record<string, unknown>,
> = (
  ctx: ParameterizedContext<ParamsT, VariablesT, BindingsT>,
  next: Next,
) => Promise<unknown> | unknown;

export const use = <
  VariablesT = DefaultVariables,
  BindingsT = Record<string, unknown>,
>(
  middleware:
    | ParameterizedMiddleware<Record<string, string>, VariablesT, BindingsT>
    | Array<
        ParameterizedMiddleware<Record<string, string>, VariablesT, BindingsT>
      >,
  options?: UseOptions<keyof UseSlots>,
): MiddlewareDefinition<
  ParameterizedMiddleware<Record<string, string>, VariablesT, BindingsT>
> => {
  return createUse<
    ParameterizedMiddleware<Record<string, string>, VariablesT, BindingsT>,
    UseOptions<keyof UseSlots>
  >(middleware, options);
};

export type RouteHandler<
  ParamsT,
  VariablesT,
  BindingsT,
  VDefs extends ValidationDefmap,
  VOpts extends ValidationOptmap = {},
> = (
  ctx: ParameterizedContext<ParamsT, VariablesT, BindingsT, VDefs, VOpts>,
  next: Next,
) => Promise<unknown> | unknown;

export type DefineRouteFactory<ParamsT, VariablesT, BindingsT> = (
  a: {
    // NOTE: The `use` helper intentionally does not accept validation types.
    // Allowing these type parameters on `use` would be misleading,
    // since middleware operates across multiple request methods with varying types.
    use: (
      middleware:
        | ParameterizedMiddleware<ParamsT, VariablesT, BindingsT>
        | Array<ParameterizedMiddleware<ParamsT, VariablesT, BindingsT>>,
      options?: UseOptions,
    ) => MiddlewareDefinition<
      ParameterizedMiddleware<ParamsT, VariablesT, BindingsT>
    >;
  } & {
    [M in HTTPMethod]: <
      VDefs extends ValidationDefmap,
      VOpts extends ValidationOptmap = {},
    >(
      handler:
        | RouteHandler<ParamsT, VariablesT, BindingsT, VDefs, VOpts>
        | Array<RouteHandler<ParamsT, VariablesT, BindingsT, VDefs, VOpts>>,
    ) => HandlerDefinition<
      ParameterizedMiddleware<ParamsT, VariablesT, BindingsT>
    >;
  },
) => Array<
  RouteDefinitionItem<ParameterizedMiddleware<ParamsT, VariablesT, BindingsT>>
>;

type ParamsMap<
  Mappings extends Array<[string, unknown, boolean]>,
  Refinements extends Array<unknown>,
> = {
  [I in Extract<keyof Mappings, `${number}`> as Mappings[I] extends [
    infer ParamName extends string,
    ...Array<unknown>,
  ]
    ? ParamName
    : never]: Mappings[I] extends [string, infer Default, true]
    ? I extends keyof Refinements
      ? Refinements[I]
      : Default
    : Mappings[I] extends [string, infer Default, false]
      ? I extends keyof Refinements
        ? Refinements[I] | undefined
        : Default | undefined
      : never;
};

export const defineRoute: <
  R extends keyof RouteMap,
  ParamsD extends RouteMap[R]["paramsDefaults"] = RouteMap[R]["paramsDefaults"],
  VariablesT extends object = object,
  BindingsT extends object = object,
>(
  factory: DefineRouteFactory<
    ParamsMap<RouteMap[R]["paramsMappings"], ParamsD>,
    VariablesT & RouteMap[R]["cascadingState"],
    BindingsT
  >,
) => Array<
  RouteDefinitionItem<
    ParameterizedMiddleware<
      ParamsMap<RouteMap[R]["paramsMappings"], ParamsD>,
      VariablesT & RouteMap[R]["cascadingState"],
      BindingsT
    >
  >
> = (factory) => {
  const createHandler = <MiddlewareT>(method: HTTPMethod) => {
    return (middleware: MiddlewareT | Array<MiddlewareT>) => {
      return {
        kind: "handler",
        method,
        middleware: [middleware].flat(),
      };
    };
  };
  return factory({
    HEAD: createHandler("HEAD") as never,
    OPTIONS: createHandler("OPTIONS") as never,
    GET: createHandler("GET") as never,
    POST: createHandler("POST") as never,
    PUT: createHandler("PUT") as never,
    PATCH: createHandler("PATCH") as never,
    DELETE: createHandler("DELETE") as never,
    // route-specific `use`, contains types for current route
    use: use as never,
  });
};
