import { describe, expect, test } from "vitest";

import { createValidationSchemaFactory } from "#/typebox/index";
import de from "#/typebox/language-packs/de";
import en from "#/typebox/language-packs/en";
import type { ValidationMessages } from "#/typebox/types";

const schemaFactory = (
  options: {
    messages?: ValidationMessages;
    getCookie?: () => string | Record<string, string> | undefined;
  } = {},
) => {
  const { messages, ...rest } = options;
  return createValidationSchemaFactory({
    ...rest,
    messages: {
      en: { ...en, ...messages?.en },
      de: { ...de, ...messages?.de },
      ...(messages?.default ? { default: messages.default } : {}),
      ...(messages?.cookie ? { cookie: messages.cookie } : {}),
    },
  })({ type: "string", minLength: 5 }, { route: "test", target: "json" });
};

describe("validation messages", () => {
  test("defaults to English", () => {
    const schema = schemaFactory();

    expect(schema.errors("hi")[0]?.message).toEqual(
      "must be at least 5 characters long",
    );
  });

  test("uses the language pack selected by the cookie", () => {
    const schema = schemaFactory();

    expect(
      schema.errors("hi", { cookies: { lang: "de" } })[0]?.message,
    ).toEqual("muss mindestens 5 Zeichen lang sein");
  });

  test("applies custom message overrides and keeps pack defaults", () => {
    const schema = schemaFactory({
      messages: {
        de: { STRING_MIN_LENGTH: "mindestens %d Zeichen" },
      },
    });

    const errors = schema.errors("hi", "de");
    expect(errors[0]?.message).toEqual("mindestens 5 Zeichen");
  });

  test("supports a custom cookie name and default language", () => {
    const schema = schemaFactory({
      messages: {
        default: "de",
        cookie: "locale",
      },
    });

    expect(schema.errors("hi")[0]?.message).toEqual(
      "muss mindestens 5 Zeichen lang sein",
    );
    expect(
      schema.errors("hi", { cookies: { locale: "en" } })[0]?.message,
    ).toEqual("must be at least 5 characters long");
  });

  test("falls back to default, then en, for unsupported cookie languages", () => {
    const withDefault = schemaFactory({
      messages: { default: "de", cookie: "lang" },
    });
    const withoutDefault = schemaFactory();

    expect(
      withDefault.errors("hi", { cookies: { lang: "fr" } })[0]?.message,
    ).toEqual("muss mindestens 5 Zeichen lang sein");
    expect(
      withoutDefault.errors("hi", { cookies: { lang: "fr" } })[0]?.message,
    ).toEqual("must be at least 5 characters long");
  });

  test("treats languages without a loaded pack as unsupported", () => {
    const schema = createValidationSchemaFactory({
      messages: { en },
    })({ type: "string", minLength: 5 }, { route: "test", target: "json" });

    expect(
      schema.errors("hi", { cookies: { lang: "de" } })[0]?.message,
    ).toEqual("must be at least 5 characters long");
  });

  test("reads the cookie provided by the runtime", () => {
    const schema = schemaFactory({
      messages: { cookie: "lang" },
      getCookie: () => "lang=de; theme=dark",
    });

    expect(schema.errorMessage("hi")).toContain(
      "muss mindestens 5 Zeichen lang sein",
    );
  });

  test("localizes ValidationError fields", () => {
    const schema = schemaFactory();

    try {
      schema.validate("hi", "de");
      expect.unreachable("validate should throw");
    } catch (error) {
      const validationError = error as {
        errors: Array<{ message: string }>;
        errorMessage: string;
        errorSummary: string;
      };
      expect(validationError.errors[0]?.message).toEqual(
        "muss mindestens 5 Zeichen lang sein",
      );
      expect(validationError.errorMessage).toEqual(
        "muss mindestens 5 Zeichen lang sein",
      );
      expect(validationError.errorSummary).toEqual(
        "muss mindestens 5 Zeichen lang sein",
      );
    }
  });
});
