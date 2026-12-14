import { load } from "cheerio";
import { describe, expect, test } from "vitest";

import { snapshotNameFor } from "..";
import { nestedRoutes } from "../@fixtures/generic/routes";
import { setupTestProject } from "../setup";

describe("layouts", async ({ afterAll }) => {
  const {
    //
    bootstrapProject,
    withPageContent,
    createPageRoutes,
    createPageRouteFiles,
  } = await setupTestProject({ frontend: "solid" });

  const teardown = await bootstrapProject(async () => {
    await createPageRoutes(nestedRoutes);
    await createPageRouteFiles(nestedRoutes, async ({ name, file }) => {
      return () => {
        if (file === "page") {
          return `
            export default function Page() {
              return <div>{"${name}"}</div>;
            };
          `;
        }

        return `
          export default function Layout(props) {
            return <div data-layout="${name}">{props.children}</div>;
          };
        `;
      };
    });
  });

  afterAll(teardown);

  for (const { name, params } of nestedRoutes.filter(
    (e) => e.file === "page",
  )) {
    const snapshotName = snapshotNameFor(name, params);
    test(snapshotName, async () => {
      const { content } = await withPageContent([name, params]);
      const $ = load(content);
      // route data suspension leaves hydration scripts in the SSR markup
      $("script").remove();
      await expect($("#app").html()).toMatchFileSnapshot(
        `../@snapshots/layouts/${snapshotName}.html`,
      );
    });
  }
});
