import { describe, expect, test } from "vitest";

import { createRouteErrors, type RouteErrors } from "../src/ssr/errors";

const record = (): RouteErrors => ({ recovered: [] });

describe("createRouteErrors", () => {
  test("each render records into its own errors", async () => {
    const routeErrors = createRouteErrors();

    const first = record();
    const second = record();

    const firstError = new Error("first render");
    const secondError = new Error("second render");

    await Promise.all([
      routeErrors.run(first, async () => {
        await Promise.resolve();
        routeErrors.reportRouteError(firstError);
      }),
      routeErrors.run(second, async () => {
        await Promise.resolve();
        routeErrors.reportHandledError(secondError);
      }),
    ]);

    expect(first).toEqual({ failed: { error: firstError }, recovered: [] });
    expect(second).toEqual({ handled: { error: secondError }, recovered: [] });
  });

  test("source folders in one process keep their records apart", () => {
    // every folder's SSR bundle creates its own
    const folderA = createRouteErrors();
    const folderB = createRouteErrors();

    const errors = record();

    folderA.run(errors, () => {
      folderB.reportRouteError(new Error("not folder A's"));
    });

    expect(errors).toEqual({ recovered: [] });
  });

  test("the first error of each kind is kept, recovered errors accumulate", () => {
    const routeErrors = createRouteErrors();
    const errors = record();

    const [failed, later, handled, recoveredA, recoveredB] = [
      new Error("failed"),
      new Error("later"),
      new Error("handled"),
      new Error("recovered a"),
      new Error("recovered b"),
    ];

    routeErrors.run(errors, () => {
      routeErrors.reportRouteError(failed);
      routeErrors.reportRouteError(later);
      routeErrors.reportHandledError(handled);
      routeErrors.reportRecoveredError(recoveredA);
      routeErrors.reportRecoveredError(recoveredB);
    });

    expect(errors).toEqual({
      failed: { error: failed },
      handled: { error: handled },
      recovered: [recoveredA, recoveredB],
    });
  });

  test("a report outside any render is recorded nowhere", () => {
    const { reportRouteError } = createRouteErrors();
    expect(() => reportRouteError(new Error("no render"))).not.toThrow();
  });

  test("a thrown undefined is still recorded", () => {
    const routeErrors = createRouteErrors();
    const errors = record();

    routeErrors.run(errors, () => {
      routeErrors.reportRouteError(undefined);
      routeErrors.reportHandledError(undefined);
    });

    expect(errors).toEqual({
      failed: { error: undefined },
      handled: { error: undefined },
      recovered: [],
    });
  });

  test("a thrown Response is a redirect, not a failure", () => {
    const routeErrors = createRouteErrors();
    const errors = record();

    routeErrors.run(errors, () => {
      routeErrors.reportRouteError(
        new Response(null, { status: 302, headers: { Location: "/x" } }),
      );
    });

    expect(errors).toEqual({ recovered: [] });
  });
});
