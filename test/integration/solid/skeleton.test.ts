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
  } = await setupTestProject({ frontend: "solid", skip });

  const teardown = await bootstrapProject(async () => {
    await createPageRoutes([{ name: "skeleton/slow" }], () => {
      return `
        import { defineRoute } from "_/pages";

        export default defineRoute<"skeleton/slow">({
          async load(): Promise<{ message: string }> {
            await new Promise<void>((resolve) => {
              (globalThis as unknown as { __resolveSkeletonLoad?: () => void })
                .__resolveSkeletonLoad = resolve;
            });
            return { message: "loaded" };
          },
        });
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
            import type { ParentComponent } from "solid-js";
            import { Loading } from "solid-js";

            const Layout: ParentComponent = (props) => {
              return (
                <div data-testid="layout">
                  <Loading fallback={<div data-testid="skeleton">loading</div>}>
                    {props.children}
                  </Loading>
                </div>
              );
            };

            export default Layout;
          `;
        }

        return () => `
          import { useLoaderData } from "_/use";

          export default function Page() {
            const data = useLoaderData<"skeleton/slow">();
            return <div data-testid="content">{data().message}</div>;
          }
        `;
      },
    );
  });

  afterAll(teardown);

  test("a user Loading boundary renders while route assets and loader load", async () => {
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
