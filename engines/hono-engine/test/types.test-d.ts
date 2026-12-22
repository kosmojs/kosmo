import type { IncomingMessage, ServerResponse } from "node:http";

import type { Context, MiddlewareHandler } from "hono";
import type {
  DevSetup,
  LoadedRouteSource,
  MiddlewareDefinition,
  Route,
} from "kosmojs/api";
import { expectTypeOf, test } from "vitest";

import {
  type DefaultVariables,
  defineRoute,
  type ParameterizedContext,
  type ParameterizedMiddleware,
  type RouteHandler,
  use,
} from "#/templates/lib/api";
import {
  type App,
  type AppCallback,
  type AppEnv,
  appFactory,
} from "#/templates/lib/api/app";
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

type Variables = {
  user: { id: number; role: "admin" | "user" };
  requestId: string;
};

type Bindings = {
  DB: { query: (sql: string) => Promise<Array<string>> };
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

type Ctx = ParameterizedContext<Params, Variables, Bindings, VDefs>;
type DisabledCtx = ParameterizedContext<
  Params,
  Variables,
  Bindings,
  VDefs,
  { json: { runtimeValidation: false } }
>;
type FormRawCtx = ParameterizedContext<
  Params,
  Variables,
  Bindings,
  { form: { name: string }; raw: string }
>;
type PlainCtx = ParameterizedContext<Record<string, string>, {}, {}>;

declare const ctx: Ctx;
declare const disabled: DisabledCtx;
declare const formRaw: FormRawCtx;
declare const plain: PlainCtx;
declare const middleware: ParameterizedMiddleware<
  Record<string, string>,
  Variables,
  Bindings
>;

test("parameterized context variables and bindings are typed", () => {
  expectTypeOf(ctx.get("user")).toEqualTypeOf<Variables["user"]>();
  expectTypeOf(ctx.get("requestId")).toEqualTypeOf<string>();
  expectTypeOf(ctx.env.DB).toEqualTypeOf<Bindings["DB"]>();
  expectTypeOf(ctx.set("user", { id: 1, role: "admin" })).toEqualTypeOf<void>();
  // @ts-expect-error invalid value for a variable
  ctx.set("user", { id: "1", role: "admin" });
  // @ts-expect-error unknown variable key
  ctx.get("missing");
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
  expectTypeOf(ctx.bodyparser.json<TodoBody>()).toEqualTypeOf<
    Promise<TodoBody>
  >();
  expectTypeOf(
    ctx.bodyparser.form<{ name: string }>({ dot: true, all: true }),
  ).toEqualTypeOf<Promise<{ name: string }>>();
  expectTypeOf(ctx.bodyparser.raw<string>({ as: "text" })).toEqualTypeOf<
    Promise<string>
  >();
  // @ts-expect-error invalid raw bodyparser option
  ctx.bodyparser.raw<string>({ as: "bogus" });
});

test("response json typing is derived from declared responses", () => {
  expectTypeOf(
    ctx.json({ id: 1, title: "Todo", completed: false }, 201),
  ).toEqualTypeOf<Response>();
  expectTypeOf(
    ctx.json({ id: 1, title: "Todo", completed: false }),
  ).toEqualTypeOf<Response>();
  expectTypeOf(
    ctx.json({ id: 1, title: "Todo", completed: false }, 201, {
      "x-test": "1",
    }),
  ).toEqualTypeOf<Response>();
  // @ts-expect-error response body does not match declared response
  ctx.json({ id: "wrong", title: "Todo", completed: false }, 201);
  // @ts-expect-error status is not declared for a JSON response
  ctx.json({ id: 1, title: "Todo", completed: false }, 200);
  expectTypeOf(plain.json({ any: true })).toMatchTypeOf<Response>();
});

test("middleware context is typed", () => {
  const check: ParameterizedMiddleware<
    Record<string, string>,
    Variables,
    Bindings
  > = async (inner, next) => {
    expectTypeOf(inner.get("user")).toEqualTypeOf<Variables["user"]>();
    expectTypeOf(inner.env.DB).toEqualTypeOf<Bindings["DB"]>();
    inner.set("user", { id: 1, role: "admin" });
    // @ts-expect-error invalid value for a variable
    inner.set("user", { id: "1", role: "admin" });
    await next();
  };
  void check;
  expectTypeOf(middleware).toBeFunction();
});

test("use helper types middleware context and options", () => {
  const wrapped = use<Variables>(async (inner, next) => {
    expectTypeOf(inner.get("user")).toEqualTypeOf<Variables["user"]>();
    expectTypeOf(inner.get("requestId")).toEqualTypeOf<string>();
    inner.set("requestId", "req-1");
    return next();
  });
  expectTypeOf(wrapped.kind).toEqualTypeOf<"middleware">();
  const wrappedArray = use<Variables, Bindings>([middleware, middleware]);
  expectTypeOf(wrappedArray.kind).toEqualTypeOf<"middleware">();
  use<Variables, Bindings>(middleware, {
    slot: "edge:auth",
    on: ["GET", "POST"],
    debug: "auth",
  });
  // @ts-expect-error unknown middleware slot
  use<Variables, Bindings>(middleware, { slot: "not-a-slot" });
  // @ts-expect-error unknown HTTP method
  use<Variables, Bindings>(middleware, { on: ["NOPE"] });
});

test("route handlers infer variables, bindings, and validated values", () => {
  const handler: RouteHandler<Params, Variables, Bindings, VDefs> = async (
    inner,
  ) => {
    expectTypeOf(inner.get("user")).toEqualTypeOf<Variables["user"]>();
    expectTypeOf(inner.env.DB).toEqualTypeOf<Bindings["DB"]>();
    expectTypeOf(inner.validated.params).toEqualTypeOf<Params>();
    expectTypeOf(inner.validated.json).toEqualTypeOf<TodoBody>();
    return inner.json({ id: 1, title: "Todo", completed: false }, 201);
  };
  void handler;
});

test("defineRoute maps route params and cascading context", () => {
  defineRoute<"users">(({ GET }) => [
    GET((inner) => {
      expectTypeOf(inner.validated.params).toExtend<{}>();
      expectTypeOf(inner.validated.params).not.toBeAny();
      expectTypeOf(inner.validated.params).not.toBeUnknown();
      expectTypeOf(inner.get("session")).toEqualTypeOf<{ userId: number }>();
    }),
  ]);

  defineRoute<"users/[id]", [number]>(({ GET, PATCH }) => [
    GET<{
      query: { page: number };
      headers: { authorization: string };
      cookies: { session?: string };
      response: [201, "json", TodoResponse] | [204];
    }>((inner) => {
      expectTypeOf(inner.validated.params).toEqualTypeOf<{ id: number }>();
      expectTypeOf(inner.validated.query).toEqualTypeOf<{ page: number }>();
      expectTypeOf(inner.validated.headers).toEqualTypeOf<{
        authorization: string;
      }>();
      expectTypeOf(inner.validated.cookies).toEqualTypeOf<{
        session?: string;
      }>();
      return inner.json({ id: 1, title: "Todo", completed: false }, 201);
    }),
    PATCH<{ json: TodoBody; response: [200, "json", TodoResponse] }>(
      (inner) => {
        expectTypeOf(inner.validated.json).toEqualTypeOf<TodoBody>();
        return inner.json({ id: 1, title: "Todo", completed: false }, 200);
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
      return inner.json({ id: "wrong", title: "Todo", completed: false }, 200);
    }),
  ]);
});

test("defineRoute merges route variables, bindings, and inline middleware", () => {
  defineRoute<"users", [], { permissions: Array<"read" | "write"> }, Bindings>(
    ({ GET, use: inlineUse }) => [
      inlineUse(async (inner, next) => {
        expectTypeOf(inner.get("permissions")).toEqualTypeOf<
          Array<"read" | "write">
        >();
        expectTypeOf(inner.get("session")).toEqualTypeOf<{ userId: number }>();
        expectTypeOf(inner.env.DB).toEqualTypeOf<Bindings["DB"]>();
        return next();
      }),
      GET<{
        json: TodoBody;
        response: [200, "json", TodoResponse];
      }>((inner) => {
        expectTypeOf(inner.get("permissions")).toEqualTypeOf<
          Array<"read" | "write">
        >();
        expectTypeOf(inner.get("session")).toEqualTypeOf<{ userId: number }>();
        expectTypeOf(inner.env.DB).toEqualTypeOf<Bindings["DB"]>();
        expectTypeOf(inner.validated.json).toEqualTypeOf<TodoBody>();
        return inner.json({ id: 1, title: "Todo", completed: false }, 200);
      }),
    ],
  );
});

declare const routeSource: LoadedRouteSource<ParameterizedMiddleware>;
declare const honoCtx: Context;

test("api template modules expose typed contracts", () => {
  type Handler = Parameters<typeof errorHandlerFactory>[0];
  expectTypeOf<Parameters<Handler>[1]>().toEqualTypeOf<Context<AppEnv>>();
  expectTypeOf<ReturnType<Handler>>().toEqualTypeOf<
    Promise<Response> | Response
  >();
  const errorHandler = errorHandlerFactory(async () => new Response());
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

  expectTypeOf(routes).toEqualTypeOf<Array<Route<MiddlewareHandler>>>();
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

  const meta = createMetaparsers(routeSource, honoCtx);
  expectTypeOf(meta.method()).toEqualTypeOf<unknown>();
  expectTypeOf(meta.pathname()).toEqualTypeOf<unknown>();
  expectTypeOf(meta.params()).toEqualTypeOf<unknown>();
  expectTypeOf(meta.query()).toEqualTypeOf<unknown>();
  expectTypeOf(meta.headers()).toEqualTypeOf<unknown>();
  expectTypeOf(meta.cookies()).toEqualTypeOf<unknown>();
  const bodies = createBodyparsers(routeSource, honoCtx);
  expectTypeOf(bodies.json()).toEqualTypeOf<Promise<unknown>>();
  expectTypeOf(bodies.form({ dot: true, all: true })).toEqualTypeOf<
    Promise<unknown>
  >();
  expectTypeOf(bodies.raw({ as: "text" })).toEqualTypeOf<Promise<unknown>>();
  // @ts-expect-error invalid raw bodyparser option
  bodies.raw({ as: "bogus" });
  expectTypeOf<BodyparserOptions["form"]>().toEqualTypeOf<{
    all?: boolean;
    dot?: boolean;
  }>();

  expectTypeOf(srcUse).toEqualTypeOf<
    Array<
      MiddlewareDefinition<
        ParameterizedMiddleware<
          Record<string, string>,
          DefaultVariables,
          Record<string, unknown>
        >
      >
    >
  >();
});
