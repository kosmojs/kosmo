import type { QueryClient } from "@tanstack/react-query";
import type {
  PageErrorProps,
  RenderToStream,
  RenderToString,
  RouterFactoryReturn,
  SSRSetup,
} from "kosmojs";
import type { Navigate, SetParams, SetSearchParams } from "kosmojs/pages";
import type { JSX, ReactNode } from "react";
import type { RouteObject } from "react-router";
import { expectTypeOf, test } from "vitest";

import type { AppProvider } from "#/templates/lib/app";
import type { AppProvider as TsqAppProvider } from "#/templates/lib/app-tsq";
import type { Route } from "#/templates/lib/base";
import { errorPageFactory } from "#/templates/lib/pages";
import { createQueryClient, getQueryClient } from "#/templates/lib/query";
import {
  normalizeParams,
  useLoaderData,
  useNavigate,
  useParams,
  useParamsEntries,
  useRoute,
  useSearchParams,
} from "#/templates/lib/use";
import type srcApp from "#/templates/src/app";
import type Link from "#/templates/src/components/Link";
import "#/templates/src/entry/client";
import srcServerEntry from "#/templates/src/entry/server";
import srcRouter from "#/templates/src/router";

import { defineRoute } from "../../core-engine/src/templates/lib/pages/base";

type LoaderData = {
  index: undefined;
  users: { total: number; items: Array<{ id: number; name: string }> };
  "users/[id]": { id: number; name: string; roles: Array<"admin" | "user"> };
  "search/{query}": Array<{ id: number; title: string }>;
  "files/{...path}": { path: Array<string>; size: number };
};

type Params = {
  index: {};
  users: {};
  "users/[id]": { id: number };
  "search/{query}": { query?: string };
  "files/{...path}": { path: Array<string> };
};

type Query = {
  index: Record<string, unknown>;
  users: { page: number; active?: boolean } & { [key: string]: unknown };
  "users/[id]": { tab?: "profile" | "posts" } & { [key: string]: unknown };
  "search/{query}": Record<string, unknown>;
  "files/{...path}": Record<string, unknown>;
};

type NavigationTarget =
  | ["index"]
  | ["users"]
  | ["users/[id]", id: number]
  | ["search/{query}", query?: string]
  | ["files/{...path}", path: Array<string>];

test("use hooks are typed from route maps", () => {
  expectTypeOf(useLoaderData<"users/[id]">()).toEqualTypeOf<
    LoaderData["users/[id]"]
  >();
  expectTypeOf(useLoaderData<"index">()).toEqualTypeOf<undefined>();
  expectTypeOf(useLoaderData()).toEqualTypeOf<LoaderData[keyof LoaderData]>();
  // @ts-expect-error unknown route name
  useLoaderData<"missing">();

  expectTypeOf(useParams<"users/[id]">()).toEqualTypeOf<
    [Params["users/[id]"], SetParams<Params["users/[id]"]>]
  >();
  expectTypeOf(useParams<"search/{query}">()).toEqualTypeOf<
    [Params["search/{query}"], SetParams<Params["search/{query}"]>]
  >();
  expectTypeOf(useParams<"files/{...path}">()).toEqualTypeOf<
    [Params["files/{...path}"], SetParams<Params["files/{...path}"]>]
  >();
  expectTypeOf(useParams()).toEqualTypeOf<
    [Params[keyof Params], SetParams<Params[keyof Params]>]
  >();
  // @ts-expect-error unknown route name
  useParams<"missing">();

  const [, setParams] = useParams<"users/[id]">();
  setParams({ id: 2 });
  setParams({ id: 2 }, { replace: true, query: { tab: "profile" } });

  expectTypeOf(useSearchParams<"users">()).toEqualTypeOf<
    [Query["users"], SetSearchParams<Query["users"]>]
  >();
  expectTypeOf(useSearchParams<"index">()).toEqualTypeOf<
    [Query["index"], SetSearchParams<Query["index"]>]
  >();
  expectTypeOf(useSearchParams()).toEqualTypeOf<
    [Query[keyof Query], SetSearchParams<Query[keyof Query]>]
  >();
  // @ts-expect-error unknown route name
  useSearchParams<"missing">();

  const [, setSearchParams] = useSearchParams<"users">();
  setSearchParams({ page: 2 });
  setSearchParams({ page: 2 }, { replace: true });

  expectTypeOf(normalizeParams("users/[id]", { id: "1" })).toEqualTypeOf<
    Record<string, unknown>
  >();
});

test("useRoute and useParamsEntries are typed from route maps", () => {
  expectTypeOf(useRoute()).toEqualTypeOf<Route>();
  expectTypeOf(useRoute().name).toEqualTypeOf<string>();
  expectTypeOf(useRoute().params).toEqualTypeOf<
    Record<string, string | Array<string>>
  >();
  expectTypeOf(useRoute().paramsEntries).toEqualTypeOf<
    [keys: Array<string>, values: Array<unknown>]
  >();
  expectTypeOf(useRoute().searchParams).toEqualTypeOf<
    Record<string, unknown>
  >();
  expectTypeOf(useRoute().loaderData).toEqualTypeOf<Record<string, unknown>>();

  expectTypeOf(useParamsEntries<"users/[id]">()[0]).toEqualTypeOf<
    Array<keyof Params["users/[id]"]>
  >();
  expectTypeOf(useParamsEntries<"users/[id]">()[1]).toEqualTypeOf<
    [id: number]
  >();
  expectTypeOf(useParamsEntries()[0]).toExtend<ReadonlyArray<string>>();
  expectTypeOf(useParamsEntries()[1]).toExtend<ReadonlyArray<unknown>>();
  // @ts-expect-error unknown route name
  useParamsEntries<"missing">();
});

test("useNavigate is typed from route tuples", () => {
  expectTypeOf(useNavigate()).toEqualTypeOf<Navigate<NavigationTarget>>();

  const navigate = useNavigate();
  expectTypeOf(
    navigate(["users/[id]", 1]),
  ).toEqualTypeOf<void | Promise<void>>();
  navigate(["users"], { query: { page: 2 }, replace: true });
  navigate(["search/{query}"]);
  // @ts-expect-error missing route parameter
  navigate(["users/[id]"]);
  // @ts-expect-error wrong route parameter type
  navigate(["users/[id]", "1"]);
  // @ts-expect-error unknown route
  navigate(["missing"]);
  // @ts-expect-error invalid navigate option
  navigate(["index"], { replace: "yes" });
});

test("defineRoute types route contract options", () => {
  const route = defineRoute<"users/[id]", [number]>({
    staticParams: [[1]],
    redirect({ params, query }) {
      expectTypeOf(params).toEqualTypeOf<Params["users/[id]"]>();
      expectTypeOf(query).toEqualTypeOf<Query["users/[id]"]>();
      return "/login";
    },
    async load({ params, query, signal }) {
      expectTypeOf(params).toEqualTypeOf<Params["users/[id]"]>();
      expectTypeOf(query).toEqualTypeOf<Query["users/[id]"]>();
      expectTypeOf(signal).toEqualTypeOf<AbortSignal | undefined>();
      return { custom: true };
    },
  });
  void route;

  defineRoute<"users">({ load: "users" });
  defineRoute<"users/[id]", [number]>({ load: "users/[id]" });
  defineRoute<"users">({ staticParams: [[]] });
  defineRoute<"search/{query}">({ staticParams: [[], ["hello"]] });
  defineRoute<"files/{...path}", [Array<string>]>({
    staticParams: [[["a", "b"]]],
  });
  defineRoute<"users">({ redirect: "/users" });

  // @ts-expect-error unknown route name
  defineRoute<"missing">({});
  // @ts-expect-error missing required params refinement slot
  defineRoute<"users/[id]", []>({});
  // @ts-expect-error invalid staticParams entry
  defineRoute<"users/[id]", [number]>({ staticParams: [["bad"]] });
  // @ts-expect-error unknown API route loader
  defineRoute<"users">({ load: "missing" });
  // @ts-expect-error API route params do not match page params
  defineRoute<"users/[id]", [number]>({ load: "mismatch" });
  // @ts-expect-error API route without GET is not a valid loader
  defineRoute<"users/[id]", [number]>({ load: "posts" });
  // @ts-expect-error invalid redirect type
  defineRoute<"users">({ redirect: 123 });
});

test("errorPageFactory types error page props", () => {
  expectTypeOf<
    Parameters<Parameters<typeof errorPageFactory>[0]>[0]
  >().toEqualTypeOf<PageErrorProps>();
  expectTypeOf<
    Parameters<ReturnType<typeof errorPageFactory>>[0]
  >().toEqualTypeOf<PageErrorProps>();
  expectTypeOf<PageErrorProps["kind"]>().toEqualTypeOf<
    "http" | "fetch" | "validation"
  >();
  expectTypeOf<PageErrorProps["reset"]>().toEqualTypeOf<
    (() => void) | undefined
  >();
  // @ts-expect-error factory callback must accept PageErrorProps
  errorPageFactory((props: { unknown: string }) => null as never);
});

test("Link component props use typed route tuples", () => {
  type Props = Parameters<typeof Link>[0];
  expectTypeOf<Props["to"]>().toEqualTypeOf<NavigationTarget>();
  expectTypeOf<Props["query"]>().toEqualTypeOf<
    Record<string | number, unknown> | undefined
  >();

  const valid: Props["to"] = ["users/[id]", 1];
  void valid;
  const validQuery: Props["to"] = ["search/{query}", "hello"];
  void validQuery;
  // @ts-expect-error unknown route
  const invalidRoute: Props["to"] = ["missing"];
  void invalidRoute;
  // @ts-expect-error missing route parameter
  const missingParam: Props["to"] = ["users/[id]"];
  void missingParam;
  // @ts-expect-error wrong route parameter type
  const wrongParam: Props["to"] = ["users/[id]", "1"];
  void wrongParam;
});

test("query client helpers are typed", () => {
  expectTypeOf(createQueryClient()).toEqualTypeOf<QueryClient>();
  expectTypeOf(getQueryClient()).toEqualTypeOf<QueryClient>();
});

test("app, router and entry modules are typed", () => {
  expectTypeOf<Parameters<typeof AppProvider>[0]>().toEqualTypeOf<{
    children: ReactNode;
  }>();
  expectTypeOf<Parameters<typeof TsqAppProvider>[0]>().toEqualTypeOf<{
    client?: QueryClient;
    children: ReactNode;
  }>();
  expectTypeOf<ReturnType<typeof srcApp>>().toEqualTypeOf<JSX.Element>();

  const routers = srcRouter([] as Array<RouteObject>);
  expectTypeOf(routers.clientRouter()).toEqualTypeOf<
    RouterFactoryReturn<Promise<JSX.Element>>
  >();
  expectTypeOf(routers.serverRouter(new URL("http://localhost"))).toEqualTypeOf<
    RouterFactoryReturn<Promise<JSX.Element>>
  >();

  expectTypeOf(srcServerEntry).toExtend<SSRSetup<true>>();
  expectTypeOf(srcServerEntry.renderToString).toEqualTypeOf<RenderToString>();
  expectTypeOf(srcServerEntry.renderToStream).toEqualTypeOf<RenderToStream>();
});
