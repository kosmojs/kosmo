import { describe, expect, test } from "vitest";

import { importSchema } from ".";

describe("validation messages", async () => {
  const schema = await importSchema("params/[stringWithRefinements]", "params");

  test("defaults to English", () => {
    expect(schema?.errors({ stringWithRefinements: "" })[0]?.message).toEqual(
      "must be at least 1 character long",
    );
  });

  test("uses the configured language pack and override via cookie", () => {
    expect(
      schema?.errors(
        { stringWithRefinements: "" },
        { cookies: { lang: "de" } },
      )[0]?.message,
    ).toEqual("Mindestens 1 Zeichen");
  });

  test("accepts an explicit language when validating", () => {
    let error: { errorMessage: string } | undefined;

    try {
      schema?.validate({ stringWithRefinements: "" }, "de");
    } catch (caught) {
      error = caught as { errorMessage: string };
    }

    expect(error?.errorMessage).toContain("Mindestens 1 Zeichen");
  });
});
