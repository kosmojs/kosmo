import type { IncomingMessage, ServerResponse } from "node:http";

import type { RouterMiddleware } from "@koa/router";
import type {
  DevSetup,
  LoadedRouteSource,
  MiddlewareDefinition,
  Route,
} from "kosmojs/api";
import { expectTypeOf, test } from "vitest";

import {
  type DefaultContext,
  type DefaultState,
  defineRoute,
  type ParameterizedContext,
  type ParameterizedMiddleware,
  type RouteHandler,
  use,
} from "#/templates/lib/api";
import {
  type App,
  type AppCallback,
  appFactory,
} from "#/templates/lib/api/app";
import { compose } from "#/templates/lib/api/compose";
import { devSetup } from "#/templates/lib/api/dev";
import { errorHandlerFactory } from "#/templates/lib/api/errors";
import listener from "#/templates/lib/api/listener";
import {
  type BodyparserOptions,
  createBodyparsers,
  createMetaparsers,
} from "#/templates/lib/api/parsers";
import { routes } from "#/templates/lib/api/router";
import {
  createListener,
  type NodeListener,
  serve,
} from "#/templates/lib/api/server";
import srcApp from "#/templates/src/app";
import srcDev from "#/templates/src/dev";
import srcErrors from "#/templates/src/errors";
import srcUse from "#/templates/src/use";

type Params = {
  id: number;
  action: "retrieve" | "update" | "delete";
  tag?: string;
  path: Array<string>;
};

type State = {
  permissions: Array<"read" | "write">;
  user: { id: number; name: string };
};

type Context = {
  authorizedUser: { id: number; name: string };
};

type TodoBody = {
  title: string;
  completed?: boolean;
};

type TodoResponse = {
  id: number;
  title: string;
  completed: boolean;
};

type VDefs = {
  query: { page: number; active?: boolean };
  headers: { authorization: string };
  cookies: { session?: string };
  json: TodoBody;
  response: [201, "json", TodoResponse] | [204];
};

type Ctx = ParameterizedContext<Params, State, Context, VDefs>;
type DisabledCtx = ParameterizedContext<
  Params,
  State,
  Context,
  VDefs,
  { json: { runtimeValidation: false } }
>;
type FormRawCtx = ParameterizedContext<
  Params,
  State,
  Context,
  { form: { name: string }; raw: string }
>;

declare const ctx: Ctx;
declare const disabled: DisabledCtx;
declare const formRaw: FormRawCtx;
declare const middleware: ParameterizedMiddleware<
  Record<string, string>,
  State,
  Context
>;

test("parameterized context state and context are typed", () => {
  expectTypeOf(ctx.state.permissions).toEqualTypeOf<State["permissions"]>();
  expectTypeOf(ctx.state.user).toEqualTypeOf<State["user"]>();
  expectTypeOf(ctx.authorizedUser).toEqualTypeOf<Context["authorizedUser"]>();
  ctx.state.user = { id: 1, name: "Ada" };
  // @ts-expect-error invalid state value
  ctx.state.user = { id: "1", name: "Ada" };
  ctx.authorizedUser = { id: 1, name: "Ada" };
  // @ts-expect-error invalid context value
  ctx.authorizedUser = { id: 1 };
});

test("validated request targets are typed", () => {
  expectTypeOf(ctx.validated.params).toEqualTypeOf<Params>();
  expectTypeOf(ctx.validated.query).toEqualTypeOf<VDefs["query"]>();
  expectTypeOf(ctx.validated.headers).toEqualTypeOf<VDefs["headers"]>();
  expectTypeOf(ctx.validated.cookies).toEqualTypeOf<VDefs["cookies"]>();
  expectTypeOf(ctx.validated.json).toEqualTypeOf<TodoBody>();
  expectTypeOf(formRaw.validated.form).toEqualTypeOf<{ name: string }>();
  expectTypeOf(formRaw.validated.raw).toEqualTypeOf<string>();
  expectTypeOf<keyof Ctx["validated"]>().toEqualTypeOf<
    "params" | "query" | "headers" | "cookies" | "json"
  >();
  expectTypeOf(disabled.validated.query).toEqualTypeOf<VDefs["query"]>();
  // @ts-expect-error runtimeValidation:false removes json from validated
  void disabled.validated.json;
});

test("metaparsers and bodyparsers are typed", () => {
  expectTypeOf(ctx.metaparser.method()).toEqualTypeOf<unknown>();
  expectTypeOf(ctx.metaparser.pathname()).toEqualTypeOf<unknown>();
  expectTypeOf(ctx.metaparser.params<Params>()).toEqualTypeOf<Params>();
  expectTypeOf(ctx.metaparser.query<{ page: number }>()).toEqualTypeOf<{
    page: number;
  }>();
  expectTypeOf(ctx.metaparser.headers<Record<string, string>>()).toEqualTypeOf<
    Record<string, string>
  >();
  expectTypeOf(ctx.metaparser.cookies<Record<string, string>>()).toEqualTypeOf<
    Record<string, string>
  >();
  expectTypeOf(ctx.bodyparser.json<TodoBody>({ limit: 100 })).toEqualTypeOf<
    Promise<TodoBody>
  >();
  expectTypeOf(
    ctx.bodyparser.form<{ name: string }>({ unwrap: true }),
  ).toEqualTypeOf<Promise<{ name: string }>>();
  expectTypeOf(ctx.bodyparser.raw<string>({ encoding: "utf-8" })).toEqualTypeOf<
    Promise<string>
  >();
  // @ts-expect-error invalid json bodyparser option
  ctx.bodyparser.json<TodoBody>({ limit: "100" });
});

test("response body typing is derived from declared responses", () => {
  ctx.body = { id: 1, title: "Todo", completed: false };
  ctx.response.body = { id: 1, title: "Todo", completed: false };
  // @ts-expect-error response body does not match declared response
  ctx.body = { id: "wrong", title: "Todo", completed: false };
  // @ts-expect-error response body does not match declared response
  ctx.response.body = { id: "wrong", title: "Todo", completed: false };
});

test("middleware context is typed", () => {
  const check: ParameterizedMiddleware<
    Record<string, string>,
    State,
    Context
  > = async (inner, next) => {
    expectTypeOf(inner.state.permissions).toEqualTypeOf<State["permissions"]>();
    expectTypeOf(inner.authorizedUser).toEqualTypeOf<
      Context["authorizedUser"]
    >();
    inner.state.user = { id: 1, name: "Ada" };
    // @ts-expect-error invalid state value
    inner.state.user = { id: "1", name: "Ada" };
    await next();
  };
  void check;
  expectTypeOf(middleware).toBeFunction();
});

test("use helper types middleware context and options", () => {
  const wrapped = use<State, Context>(async (inner, next) => {
    expectTypeOf(inner.state.permissions).toEqualTypeOf<State["permissions"]>();
    expectTypeOf(inner.authorizedUser).toEqualTypeOf<
      Context["authorizedUser"]
    >();
    return next();
  });
  expectTypeOf(wrapped.kind).toEqualTypeOf<"middleware">();
  const wrappedArray = use<State, Context>([middleware, middleware]);
  expectTypeOf(wrappedArray.kind).toEqualTypeOf<"middleware">();
  use<State, Context>(middleware, {
    slot: "edge:auth",
    on: ["GET", "POST"],
    debug: "auth",
  });
  // @ts-expect-error unknown middleware slot
  use<State, Context>(middleware, { slot: "not-a-slot" });
  // @ts-expect-error unknown HTTP method
  use<State, Context>(middleware, { on: ["NOPE"] });
});

test("route handlers infer state, context, and validated values", () => {
  const handler: RouteHandler<Params, State, Context, VDefs> = async (
    inner,
  ) => {
    expectTypeOf(inner.state.permissions).toEqualTypeOf<State["permissions"]>();
    expectTypeOf(inner.authorizedUser).toEqualTypeOf<
      Context["authorizedUser"]
    >();
    expectTypeOf(inner.validated.params).toEqualTypeOf<Params>();
    expectTypeOf(inner.validated.json).toEqualTypeOf<TodoBody>();
    inner.body = { id: 1, title: "Todo", completed: false };
  };
  void handler;

  // @ts-expect-error handler must not return a value
  const invalid: RouteHandler<Params, State, Context, VDefs> = async () => {
    return "value";
  };
  void invalid;
});

test("defineRoute maps route params and cascading context", () => {
  defineRoute<"users">(({ GET }) => [
    GET((inner) => {
      expectTypeOf(inner.validated.params).toExtend<{}>();
      expectTypeOf(inner.validated.params).not.toBeAny();
      expectTypeOf(inner.validated.params).not.toBeUnknown();
      expectTypeOf(inner.state.session).toEqualTypeOf<{ userId: number }>();
    }),
  ]);

  defineRoute<"users/[id]", [number]>(({ GET, PATCH }) => [
    GET<{
      query: { page: number };
      response: [200, "json", TodoResponse];
    }>((inner) => {
      expectTypeOf(inner.validated.params).toEqualTypeOf<{ id: number }>();
      expectTypeOf(inner.validated.query).toEqualTypeOf<{ page: number }>();
      inner.body = { id: 1, title: "Todo", completed: false };
      inner.response.body = { id: 1, title: "Todo", completed: false };
    }),
    PATCH<{ json: TodoBody; response: [200, "json", TodoResponse] }>(
      (inner) => {
        expectTypeOf(inner.validated.json).toEqualTypeOf<TodoBody>();
        inner.body = { id: 1, title: "Todo", completed: false };
      },
    ),
  ]);

  defineRoute<"search/{query}", [string]>(({ GET }) => [
    GET((inner) => {
      expectTypeOf(inner.validated.params).toEqualTypeOf<{
        query: string | undefined;
      }>();
    }),
  ]);

  // @ts-expect-error unknown route name
  defineRoute<"missing">(({ GET }) => [GET(() => {})]);
  // @ts-expect-error too many params refinement slots
  defineRoute<"users/[id]", [number, string]>(({ GET }) => [GET(() => {})]);
  defineRoute<"users/[id]", [number]>(({ GET }) => [
    GET<{ response: [200, "json", TodoResponse] }>((inner) => {
      // @ts-expect-error response body does not match declared response
      inner.body = { id: "wrong", title: "Todo", completed: false };
    }),
  ]);
  defineRoute<"users/[id]", [number]>(({ GET }) => [
    // @ts-expect-error handler must not return a value
    GET<{ response: [204] }>(() => "value"),
  ]);
});

test("defineRoute merges route state, context, and inline middleware", () => {
  defineRoute<
    "users",
    [],
    { permissions: Array<"read" | "write"> },
    { authorizedUser: { id: number; name: string } }
  >(({ GET, use: inlineUse }) => [
    inlineUse(async (inner, next) => {
      expectTypeOf(inner.state.permissions).toEqualTypeOf<
        Array<"read" | "write">
      >();
      expectTypeOf(inner.state.session).toEqualTypeOf<{ userId: number }>();
      expectTypeOf(inner.authorizedUser).toEqualTypeOf<{
        id: number;
        name: string;
      }>();
      return next();
    }),
    GET<{
      json: TodoBody;
      response: [200, "json", TodoResponse];
    }>((inner) => {
      expectTypeOf(inner.state.permissions).toEqualTypeOf<
        Array<"read" | "write">
      >();
      expectTypeOf(inner.state.session).toEqualTypeOf<{ userId: number }>();
      expectTypeOf(inner.authorizedUser).toEqualTypeOf<{
        id: number;
        name: string;
      }>();
      expectTypeOf(inner.validated.json).toEqualTypeOf<TodoBody>();
      inner.body = { id: 1, title: "Todo", completed: false };
    }),
  ]);
});

declare const routeSource: LoadedRouteSource<ParameterizedMiddleware>;
declare const koaCtx: Parameters<typeof createMetaparsers>[1];

test("api template modules expose typed contracts", () => {
  type Handler = Parameters<typeof errorHandlerFactory>[0];
  expectTypeOf<Parameters<Handler>[0]>().toEqualTypeOf<
    ParameterizedContext<unknown, DefaultState, DefaultContext>
  >();
  expectTypeOf<Parameters<Handler>[1]>().toEqualTypeOf<Function>();
  expectTypeOf<ReturnType<Handler>>().toEqualTypeOf<Promise<void>>();
  const errorHandler = errorHandlerFactory(async (_inner, next) => {
    await next();
  });
  expectTypeOf(errorHandler).toEqualTypeOf<Handler>();
  expectTypeOf(srcErrors).toEqualTypeOf<Handler>();

  expectTypeOf(appFactory()).toEqualTypeOf<App>();
  const appCallback: AppCallback = ({ app }) => {
    expectTypeOf(app).toEqualTypeOf<App>();
  };
  expectTypeOf(appFactory(appCallback, { debug: true })).toEqualTypeOf<App>();
  // @ts-expect-error app callback only receives app and router
  appFactory(({ missing }) => {});
  expectTypeOf(srcApp).toEqualTypeOf<App>();

  expectTypeOf(
    devSetup(async () => ({
      requestHandler: () => {},
      teardownHandler: () => {},
    })),
  ).toEqualTypeOf<DevSetup>();
  // @ts-expect-error dev app requires requestHandler
  devSetup(async () => ({}));
  expectTypeOf(srcDev).toEqualTypeOf<DevSetup>();

  expectTypeOf(routes).toEqualTypeOf<Array<Route<RouterMiddleware>>>();
  expectTypeOf(compose([])).toEqualTypeOf<RouterMiddleware>();
  expectTypeOf(createListener(srcApp)).toEqualTypeOf<NodeListener>();
  expectTypeOf(listener).toEqualTypeOf<NodeListener>();
  expectTypeOf(serve(srcApp)).toMatchTypeOf<Promise<unknown>>();
  expectTypeOf<Parameters<typeof createListener>[0]>().toEqualTypeOf<App>();
  expectTypeOf<
    Parameters<typeof listener>[0]
  >().toEqualTypeOf<IncomingMessage>();
  expectTypeOf<
    Parameters<typeof listener>[1]
  >().toEqualTypeOf<ServerResponse>();

  const meta = createMetaparsers(routeSource, koaCtx);
  expectTypeOf(meta.method()).toEqualTypeOf<unknown>();
  expectTypeOf(meta.pathname()).toEqualTypeOf<unknown>();
  expectTypeOf(meta.params()).toEqualTypeOf<unknown>();
  expectTypeOf(meta.query()).toEqualTypeOf<unknown>();
  expectTypeOf(meta.headers()).toEqualTypeOf<unknown>();
  expectTypeOf(meta.cookies()).toEqualTypeOf<unknown>();
  const bodies = createBodyparsers(routeSource, koaCtx);
  expectTypeOf(bodies.json()).toEqualTypeOf<Promise<unknown>>();
  expectTypeOf(bodies.json({ limit: 100 })).toEqualTypeOf<Promise<unknown>>();
  expectTypeOf(bodies.form({ unwrap: true })).toEqualTypeOf<Promise<unknown>>();
  expectTypeOf(bodies.raw({ encoding: "utf-8" })).toEqualTypeOf<
    Promise<unknown>
  >();
  // @ts-expect-error invalid json bodyparser option
  bodies.json({ limit: "100" });
  expectTypeOf<BodyparserOptions["json"]["limit"]>().toEqualTypeOf<
    number | undefined
  >();

  expectTypeOf(srcUse).toEqualTypeOf<
    Array<
      MiddlewareDefinition<
        ParameterizedMiddleware<
          Record<string, string>,
          DefaultState,
          Record<string, unknown>
        >
      >
    >
  >();
});
