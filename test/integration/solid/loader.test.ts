import { describe, expect, test } from "vitest";

import { createLoaderTests } from "../loader-factory";

describe("loader", async ({ afterAll }) => {
  const { tests, teardown, withBrowserPage } = await createLoaderTests("solid");

  afterAll(teardown);

  for (const [name, runner] of tests) {
    test(name, runner);
  }

  test("runs on link hover, before any navigation", async () => {
    await withBrowserPage(async ({ page, url, errors }) => {
      await page.goto(url("loader"));
      await page.waitForLoadState("networkidle");
      await page.hover('[data-testid="to-3"]');

      await page.waitForFunction(() => {
        const calls = (window as { __loaderCalls?: Array<string> })
          .__loaderCalls;
        return calls?.includes("3");
      });

      expect(new URL(page.url()).pathname).toMatch(/\/loader$/);
      expect(await page.locator('[data-testid="index"]').count()).toBe(1);
      expect(errors).toEqual([]);
    });
  });
});
