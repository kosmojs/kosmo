import type { PageRedirectDeclaration } from "kosmojs";

import type {
  ApiParamsMap,
  ParamsMap,
  QueryMap,
  StaticParamsMap,
} from "{{ createImport 'libCore' }}";
import type { ResponseT } from "{{ createImport 'libFetch' 'types' }}";

type ParamRefinementSlots<T extends readonly unknown[]> = {
  [K in keyof T]: unknown;
};

type Equal<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2
    ? true
    : false;

type LoadContext<Name extends keyof StaticParamsMap> = {
  params: ParamsMap[Name];
  query: QueryMap[Name];
  signal?: AbortSignal | undefined;
};

type LoadFunction<Name extends keyof StaticParamsMap> = (
  context: LoadContext<Name>,
) => unknown | Promise<unknown>;

type ApiRouteNameFor<Name extends keyof StaticParamsMap> = {
  [K in keyof ApiParamsMap & string]: K extends keyof ResponseT
    ? "GET" extends keyof ResponseT[K]
      ? Equal<StaticParamsMap[Name], ApiParamsMap[K]> extends true
        ? K
        : never
      : never
    : never;
}[keyof ApiParamsMap & string];

export type PageRouteDefinition<
  Name extends keyof StaticParamsMap,
  Load = ApiRouteNameFor<Name> | LoadFunction<Name>,
> = {
  staticParams?: Array<StaticParamsMap[Name]>;
  load?: Load;
  redirect?: PageRedirectDeclaration<ParamsMap[Name], QueryMap[Name]>;
};

export const defineRoute = <
  Name extends keyof StaticParamsMap,
  _ParamsRefinements extends ParamRefinementSlots<
    StaticParamsMap[Name]
  > = [] extends ParamRefinementSlots<StaticParamsMap[Name]>
    ? []
    : ParamRefinementSlots<StaticParamsMap[Name]>,
  _Query extends object = {},
  Options extends PageRouteDefinition<Name> = PageRouteDefinition<Name>,
>(
  options?: Options,
): Options => {
  return options ?? ({} as Options);
};
