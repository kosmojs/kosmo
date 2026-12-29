import { describe, expect, inject, test } from "vitest";

import { setupTestProject } from "../setup";

const mode = inject("MODE");
const skip = mode !== "csr";

describe("skeleton", { skip }, async ({ afterAll }) => {
  const {
    bootstrapProject,
    createPageRoutes,
    createPageRouteFiles,
    withBrowserPage,
  } = await setupTestProject({ frontend: "react", skip });

  const teardown = await bootstrapProject(async () => {
    await createPageRoutes([{ name: "skeleton/slow" }], () => {
      return `
        import { defineRoute } from "_/pages";

        export default defineRoute<"skeleton/slow">();
      `;
    });

    await createPageRouteFiles(
      [
        { name: "skeleton", file: "layout" },
        { name: "skeleton/slow", file: "page" },
      ],
      async ({ file }) => {
        if (file === "layout") {
          return () => `
            import { Suspense } from "react";
            import { Outlet } from "react-router";

            export default function Layout() {
              return (
                <div data-testid="layout">
                  <Suspense fallback={<div data-testid="skeleton">loading</div>}>
                    <Outlet />
                  </Suspense>
                </div>
              );
            }
          `;
        }

        return () => `
          import { lazy, type ReactElement } from "react";

          const Delayed = lazy(
            () =>
              new Promise<{ default: () => ReactElement }>((resolve) => {
                (
                  globalThis as unknown as {
                    __resolveSkeletonLoad?: () => void;
                  }
                ).__resolveSkeletonLoad = () => {
                  return resolve({
                    default: () => <div data-testid="content">loaded</div>,
                  });
                };
              }),
          );

          export default function Page() {
            return <Delayed />;
          }
        `;
      },
    );
  });

  afterAll(teardown);

  test("a user Suspense boundary renders while page content suspends", async () => {
    await withBrowserPage(async ({ page, url, errors }) => {
      await page.goto(url("skeleton/slow"));

      await page.waitForSelector('[data-testid="skeleton"]');
      expect(await page.locator('[data-testid="content"]').count()).toBe(0);

      await page.waitForFunction(() => {
        return (
          typeof (window as unknown as { __resolveSkeletonLoad?: unknown })
            .__resolveSkeletonLoad === "function"
        );
      });

      await page.evaluate(() => {
        (
          window as unknown as { __resolveSkeletonLoad?: () => void }
        ).__resolveSkeletonLoad?.();
      });

      await page.waitForSelector('[data-testid="content"]');
      expect(
        await page.locator('[data-testid="content"]').textContent(),
      ).toContain("loaded");
      expect(await page.locator('[data-testid="skeleton"]').count()).toBe(0);
      expect(errors).toEqual([]);
    });
  });
});
