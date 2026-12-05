import type { StaticParamsMap } from "{{ createImport 'libCore' }}";

type ParamRefinementSlots<T extends readonly unknown[]> = {
  [K in keyof T]: unknown;
};

export const defineRoute = <
  Name extends keyof StaticParamsMap,
  _ParamsRefinements extends ParamRefinementSlots<
    StaticParamsMap[Name]
  > = [] extends ParamRefinementSlots<StaticParamsMap[Name]>
    ? []
    : ParamRefinementSlots<StaticParamsMap[Name]>,
  _Query extends object = {},
>(): void => {};

export const defineStaticParams = <T extends keyof StaticParamsMap>(
  variants: Array<StaticParamsMap[T]>,
) => variants;
