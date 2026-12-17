declare module "{{ createImport 'libCore' }}" {
  export const base: string;
}

declare module "{{ createImport 'lib' 'ssg:routes' }}" {
  import type { PageRoute } from "kosmojs";
  export type StaticParams = Array<Array<string | number | Array<string | number>>>;
  const modules: Record<
    string,
    {
      module: { default?: { staticParams?: StaticParams } };
      pathPattern: string;
      params: PageRoute["params"];
    }
  >;
  export default modules;
}
