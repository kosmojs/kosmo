import type { PageRouteLoaderDefinition } from "kosmojs";

import type {
  ParamsMap,
  QueryMap,
  StaticParamsMap,
} from "{{ createImport 'libCore' }}";

type ParamRefinementSlots<T extends readonly unknown[]> = {
  [K in keyof T]: unknown;
};

export type PageRouteDefinition<
  Name extends keyof StaticParamsMap,
  LoaderData = unknown,
> = PageRouteLoaderDefinition<
  ParamsMap[Name],
  QueryMap[Name],
  LoaderData,
  StaticParamsMap[Name]
>;

export const defineRoute = <
  Name extends keyof StaticParamsMap,
  _ParamsRefinements extends ParamRefinementSlots<
    StaticParamsMap[Name]
  > = [] extends ParamRefinementSlots<StaticParamsMap[Name]>
    ? []
    : ParamRefinementSlots<StaticParamsMap[Name]>,
  _Query extends object = {},
  LoaderData = unknown,
>(
  options?: PageRouteDefinition<Name, LoaderData>,
): PageRouteDefinition<Name, LoaderData> => {
  return options ?? ({} as PageRouteDefinition<Name, LoaderData>);
};
