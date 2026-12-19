import { describe, expect, test, vi } from "vitest";

import { maybeRedirect } from "../src/pages/redirect";

const context = {
  params: { id: "abc" },
  query: { page: "nope" },
};

describe("maybeRedirect", () => {
  test("returns when no redirect is declared", async () => {
    await expect(maybeRedirect(undefined, context)).resolves.toBeUndefined();
  });

  test("a string throws a 302 Response carrying the Location", async () => {
    const error = await maybeRedirect("/new", context).catch((e) => e);

    expect(error).toBeInstanceOf(Response);
    expect(error.status).toBe(302);
    expect(error.headers.get("Location")).toBe("/new");
  });

  test("a sync function receives the raw context and propagates its Response", async () => {
    const redirect = vi.fn(() => {
      throw new Response(null, {
        status: 301,
        headers: { Location: "/from-sync" },
      });
    });

    const error = await maybeRedirect(redirect, context).catch((e) => e);

    expect(redirect).toHaveBeenCalledWith(context);
    expect(error).toBeInstanceOf(Response);
    expect(error.status).toBe(301);
    expect(error.headers.get("Location")).toBe("/from-sync");
  });

  test("an async function receives the raw context and propagates its Response", async () => {
    const redirect = vi.fn(async () => {
      throw new Response(null, {
        status: 307,
        headers: { Location: "/from-async" },
      });
    });

    const error = await maybeRedirect(redirect, context).catch((e) => e);

    expect(redirect).toHaveBeenCalledWith(context);
    expect(error).toBeInstanceOf(Response);
    expect(error.status).toBe(307);
    expect(error.headers.get("Location")).toBe("/from-async");
  });

  test("a function that returns normally lets route resolution continue", async () => {
    const redirect = vi.fn(() => {});

    await expect(maybeRedirect(redirect, context)).resolves.toBeUndefined();
    expect(redirect).toHaveBeenCalledWith(context);
  });
});
