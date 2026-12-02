import type { TypeboxOptions, TypeboxSettings } from "@kosmojs/core";
import {
  defineGeneratorFactory,
  pathResolver,
  renderFactory,
} from "@kosmojs/lib";

import * as templates from "./templates";

const defaultSettings: TypeboxSettings = {
  exactOptionalPropertyTypes: true,
};

export default defineGeneratorFactory<TypeboxOptions>(
  (projectSettings, sourceFolder, options) => {
    const { createPath, createImport, createImportHelpers } = pathResolver(
      projectSettings,
      sourceFolder,
    );

    const { renderToFile: deployLibFile } = renderFactory({
      helpers: {
        ...createImportHelpers({ origin: "lib" }),
      },
    });

    const {
      validationMessages = {},
      customTypesImport = createImport.lib(["@typebox/custom-types"], {
        origin: "lib",
      }),
      settings,
    } = { ...options };

    return {
      async seed() {
        for (const [file, template] of [
          ["custom-types.ts", templates.libTypeboxCustomTypes],
          ["error-handler.ts", templates.libTypeboxErrorHandler],
          ["index.ts", templates.libTypeboxIndex],
          ["setup.ts", templates.libTypeboxSetup],
        ]) {
          await deployLibFile(createPath.lib("@typebox", file), template, {
            validationMessages: JSON.stringify(validationMessages),
            customTypesImport,
            settings: JSON.stringify({ ...defaultSettings, ...settings }),
          });
        }
      },
    };
  },
);
