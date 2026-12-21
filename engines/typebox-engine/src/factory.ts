import type { TypeboxOptions } from "kosmojs";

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

    const { settings = {}, customTypesImport } = { ...options };

    const deployValidationMessages = async () => {
      const { validation } = sourceFolder.config;

      if (!validation) {
        return;
      }

      const configMessages =
        typeof validation === "object" //
          ? validation.messages
          : undefined;

      const languageOverrides = new Map<string, Record<string, string>>();
      const languages = new Set<string>(["en"]);

      for (const [language, value] of Object.entries(configMessages ?? {})) {
        if (language === "default" || language === "cookie") {
          continue;
        }
        if (value && typeof value === "object") {
          languages.add(language);
          languageOverrides.set(
            language,
            Object.fromEntries(
              Object.entries(value).filter(([, message]) => {
                return typeof message === "string";
              }),
            ),
          );
        }
      }

      const resolved: Record<string, string | Record<string, string>> = {
        default: configMessages?.default ?? "en",
        cookie: configMessages?.cookie ?? "lang",
      };

      languages.add(resolved.default as string);

      for (const language of [...languages].sort()) {
        let pack: Record<string, string>;
        try {
          pack = await import(
            `kosmojs/typebox/language-packs/${language}`
          ).then((e) => e.default);
        } catch {
          throw new Error(
            `validation.messages: unknown language "${language}" - no language pack found at "kosmojs/typebox/language-packs/${language}"`,
          );
        }
        resolved[language] = {
          ...pack,
          ...(languageOverrides.get(language) ?? {}),
        };
      }

      await deployLibFile(
        createPath.lib("validation-messages.json"),
        JSON.stringify(resolved, undefined, 2),
      );
    };

    return {
      virtualModules() {
        const { createImport } = pathResolver(projectSettings, sourceFolder);
        return [
          {
            // The validation language cookie differs between browser and SSR builds
            specifier: "virtual:kosmo/validation-cookie",
            csr: `export const getValidationCookie = () => typeof document !== "undefined" ? document.cookie : "";`,
            ssr: `
            import { store } from "${createImport.lib(["ssr/store"], { origin: "lib" })}";
            export const getValidationCookie = () => {
              const headers = store.getStore()?.headers;
              return new Headers(headers).get("cookie") ?? "";
            };
          `,
          },
        ];
      },

      async seed() {
        await deployValidationMessages();
        await deployLibFile(
          createPath.lib("typebox.ts"),
          templates.libTypebox,
          {
            settings: JSON.stringify(settings),
            customTypesImport,
          },
        );
      },
    };
  },
);
