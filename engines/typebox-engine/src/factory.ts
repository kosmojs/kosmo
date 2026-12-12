import type { TypeboxOptions } from "@kosmojs/core";
import { defineEngineFactory, pathResolver, renderFactory } from "@kosmojs/lib";

import * as templates from "./templates";

export default defineEngineFactory<TypeboxOptions>(
  (projectSettings, sourceFolder, options) => {
    const { createPath, createImportHelpers } = pathResolver(
      projectSettings,
      sourceFolder,
    );

    const { renderToFile: deployLibFile } = renderFactory({
      helpers: {
        ...createImportHelpers({ origin: "lib" }),
      },
    });

    const {
      settings = {},
      validationMessages = {},
      customTypesImport,
    } = { ...options };

    return {
      async seed() {
        await deployLibFile(
          createPath.lib("typebox.ts"),
          templates.libTypebox,
          {
            settings: JSON.stringify(settings),
            validationMessages: JSON.stringify(validationMessages),
            customTypesImport,
          },
        );
      },
    };
  },
);
