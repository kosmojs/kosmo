import { join } from "node:path";

import { createPathBuilder, type PageRoute } from "kosmojs";

import routes, {
  type StaticParams,
} from "{{ createImport 'lib' 'ssg:routes' }}";
import { base } from "{{ createImport 'libCore' }}";

const paramsMapper = (
  params: PageRoute["params"],
  value: StaticParams[number],
) => {
  return params.schema.reduce<Record<string, unknown>>(
    (map, { name, kind }, i) => {
      if (kind === "splat") {
        if (Array.isArray(value[i]) && value[i].length) {
          map[name] = value[i].map(String);
        }
      } else if (value[i] !== undefined) {
        map[name] = String(value[i]);
      }
      return map;
    },
    {},
  );
};

export default Object.entries(routes)
  .flatMap(([name, { module, pathPattern, params }]) => {
    if (!params.schema.length) {
      // static route
      return [pathPattern.replace(/^index\/?/, "")];
    }

    const staticParams = module.default?.staticParams;

    // a dynamic route without staticParams has nothing to pre-render
    if (!Array.isArray(staticParams)) {
      return [];
    }

    const pathBuilder = createPathBuilder(pathPattern);

    return staticParams.flatMap((entry) => {
      try {
        return [pathBuilder(paramsMapper(params, entry))];
      } catch (error) {
        console.error(`❗SSG: Failed building path for ${name}`);
        console.error(error);
        return [];
      }
    });
  })
  .map((path) => join(base, path));
