import { describe, expect, test } from "vitest";

import ar from "#/typebox/language-packs/ar";
import bg from "#/typebox/language-packs/bg";
import cs from "#/typebox/language-packs/cs";
import da from "#/typebox/language-packs/da";
import de from "#/typebox/language-packs/de";
import el from "#/typebox/language-packs/el";
import en from "#/typebox/language-packs/en";
import es from "#/typebox/language-packs/es";
import fi from "#/typebox/language-packs/fi";
import fr from "#/typebox/language-packs/fr";
import he from "#/typebox/language-packs/he";
import hi from "#/typebox/language-packs/hi";
import hr from "#/typebox/language-packs/hr";
import hu from "#/typebox/language-packs/hu";
import id from "#/typebox/language-packs/id";
import it from "#/typebox/language-packs/it";
import ja from "#/typebox/language-packs/ja";
import ko from "#/typebox/language-packs/ko";
import nb from "#/typebox/language-packs/nb";
import nl from "#/typebox/language-packs/nl";
import pl from "#/typebox/language-packs/pl";
import pt from "#/typebox/language-packs/pt";
import ro from "#/typebox/language-packs/ro";
import ru from "#/typebox/language-packs/ru";
import sr from "#/typebox/language-packs/sr";
import sv from "#/typebox/language-packs/sv";
import th from "#/typebox/language-packs/th";
import tr from "#/typebox/language-packs/tr";
import uk from "#/typebox/language-packs/uk";
import vi from "#/typebox/language-packs/vi";
import zh from "#/typebox/language-packs/zh";
import {
  type LangsUnion,
  VALIDATION_LANGS,
  type ValidationLanguagePack,
} from "#/typebox/types";

const packs: Record<LangsUnion, ValidationLanguagePack> = {
  ar,
  bg,
  cs,
  da,
  de,
  el,
  en,
  es,
  fi,
  fr,
  he,
  hi,
  hr,
  hu,
  id,
  it,
  ja,
  ko,
  nb,
  nl,
  pl,
  pt,
  ro,
  ru,
  sr,
  sv,
  th,
  tr,
  uk,
  vi,
  zh,
};

const placeholders = (value: string) => {
  return value.match(/%[sdif%]/g) ?? [];
};

describe("language packs", () => {
  test("covers every declared language", () => {
    expect(Object.keys(packs).sort()).toEqual([...VALIDATION_LANGS].sort());
  });

  test("every pack has all keys and matching placeholders", () => {
    const keys = Object.keys(en).sort() as Array<keyof ValidationLanguagePack>;

    for (const language of VALIDATION_LANGS) {
      const pack = packs[language];

      expect(Object.keys(pack).sort(), language).toEqual(keys);

      for (const key of keys) {
        expect(typeof pack[key], `${language}.${key}`).toBe("string");
        expect(placeholders(pack[key]), `${language}.${key}`).toEqual(
          placeholders(en[key]),
        );
      }
    }
  });

  test("every language localizes messages", () => {
    for (const language of VALIDATION_LANGS) {
      if (language === "en") {
        continue;
      }
      expect(packs[language].STRING_MIN_LENGTH, language).not.toEqual(
        en.STRING_MIN_LENGTH,
      );
    }
  });
});
