import type { IncomingMessage, ServerResponse } from "node:http";

import type { H3Event, Middleware } from "h3";
import type {
  DevSetup,
  LoadedRouteSource,
  MiddlewareDefinition,
  Route,
} from "kosmojs/api";
import { expectTypeOf, test } from "vitest";

import {
  type DefaultContext,
  defineRoute,
  type ParameterizedEvent,
  type ParameterizedMiddleware,
  type RouteHandler,
  use,
} from "#/templates/lib/api";
import {
  type App,
  type AppCallback,
  appFactory,
} from "#/templates/lib/api/app";
import { devSetup } from "#/templates/lib/api/dev";
import { errorHandlerFactory } from "#/templates/lib/api/errors";
import listener from "#/templates/lib/api/listener";
import {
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

type Context = {
  todo: { id: number; title: string };
  requestId: string;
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

type Event = ParameterizedEvent<Params, Context, VDefs>;

declare const ctx: Event;
declare const middleware: ParameterizedMiddleware<
  Record<string, string>,
  Context
>;

test("parameterized event context includes UseT and route context", () => {
  expectTypeOf(ctx.context.todo).toEqualTypeOf<Context["todo"]>();
  expectTypeOf(ctx.context.requestId).toEqualTypeOf<string>();
  expectTypeOf<Event["context"]["todo"]>().toEqualTypeOf<Context["todo"]>();
  expectTypeOf<Event["context"]["requestId"]>().toEqualTypeOf<string>();
});

test("validated request targets are typed", () => {
  expectTypeOf(ctx.validated.params).toEqualTypeOf<Params>();
  expectTypeOf(ctx.validated.query).toEqualTypeOf<VDefs["query"]>();
  expectTypeOf(ctx.validated.headers).toEqualTypeOf<VDefs["headers"]>();
  expectTypeOf(ctx.validated.cookies).toEqualTypeOf<VDefs["cookies"]>();
  expectTypeOf(ctx.validated.json).toEqualTypeOf<TodoBody>();
  expectTypeOf(formRaw.validated.form).toEqualTypeOf<{ name: string }>();
  expectTypeOf(formRaw.validated.raw).toEqualTypeOf<string>();
  expectTypeOf<keyof Event["validated"]>().toEqualTypeOf<
    "params" | "query" | "headers" | "cookies" | "json"
  >();
});

type DisabledEvent = ParameterizedEvent<
  Params,
  Context,
  VDefs,
  { json: { runtimeValidation: false } }
>;
type FormRawEvent = ParameterizedEvent<
  Params,
  Context,
  { form: { name: string }; raw: string }
>;
declare const disabled: DisabledEvent;
declare const formRaw: FormRawEvent;

test("validated omits targets with runtimeValidation disabled", () => {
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
  expectTypeOf(ctx.bodyparser.form<{ name: string }>()).toEqualTypeOf<
    Promise<{ name: string }>
  >();
  expectTypeOf(ctx.bodyparser.raw<string>()).toEqualTypeOf<Promise<string>>();
  // @ts-expect-error H3 body parser takes no options
  ctx.bodyparser.json<TodoBody>({ limit: 1 });
});

test("middleware context and next are typed", () => {
  expectTypeOf(middleware).toBeFunction();
  expectTypeOf<
    Parameters<typeof middleware>[0]["context"]["todo"]
  >().toEqualTypeOf<Context["todo"]>();
  expectTypeOf<Parameters<typeof middleware>[1]>().toBeFunction();
});

test("use helper types middleware context and options", () => {
  const wrapped = use<Context>(async (inner, next) => {
    expectTypeOf(inner.context.todo).toEqualTypeOf<Context["todo"]>();
    expectTypeOf(inner.context.requestId).toEqualTypeOf<string>();
    return next();
  });
  expectTypeOf(wrapped.kind).toEqualTypeOf<"middleware">();
  const wrappedArray = use<Context>([middleware, middleware]);
  expectTypeOf(wrappedArray.kind).toEqualTypeOf<"middleware">();
  use<Context>(middleware, {
    slot: "edge:auth",
    on: ["GET", "POST"],
    debug: "auth",
  });
  // @ts-expect-error unknown middleware slot
  use<Context>(middleware, { slot: "not-a-slot" });
  // @ts-expect-error unknown HTTP method
  use<Context>(middleware, { on: ["NOPE"] });
});

test("route handlers infer validated values, context, and return type", () => {
  const handler: RouteHandler<Params, Context, VDefs> = async (inner) => {
    expectTypeOf(inner.validated.params).toEqualTypeOf<Params>();
    expectTypeOf(inner.validated.json).toEqualTypeOf<TodoBody>();
    expectTypeOf(inner.context.todo).toEqualTypeOf<Context["todo"]>();
    return { id: 1, title: "Todo", completed: false };
  };
  void handler;

  // @ts-expect-error handler must return a declared response body
  const invalid: RouteHandler<Params, Context, VDefs> = async () => ({
    id: "wrong",
    title: "Todo",
    completed: false,
  });
  void invalid;

  const open: RouteHandler<Params, Context, {}> = async () => "anything";
  void open;
});

test("defineRoute maps route params and cascading context", () => {
  defineRoute<"users">(({ GET }) => [
    GET((inner) => {
      expectTypeOf(inner.validated.params).toExtend<{}>();
      expectTypeOf(inner.validated.params).not.toBeAny();
      expectTypeOf(inner.validated.params).not.toBeUnknown();
      expectTypeOf(inner.context.session).toEqualTypeOf<{
        userId: number;
      }>();
    }),
  ]);

  defineRoute<"users/[id]", [number]>(({ GET, PATCH }) => [
    GET<{ query: { page: number } }>((inner) => {
      expectTypeOf(inner.validated.params).toEqualTypeOf<{ id: number }>();
      expectTypeOf(inner.validated.query).toEqualTypeOf<{ page: number }>();
    }),
    PATCH<{ json: TodoBody; response: [200, "json", TodoResponse] }>(
      (inner) => {
        expectTypeOf(inner.validated.json).toEqualTypeOf<TodoBody>();
        return { id: 1, title: "Todo", completed: false };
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
    // @ts-expect-error response body does not match declared response
    GET<{ response: [200, "json", TodoResponse] }>(() => ({
      id: "wrong",
      title: "Todo",
      completed: false,
    })),
  ]);
});

test("defineRoute merges route context and inline middleware", () => {
  defineRoute<"users", [], { permissions: Array<"read" | "write"> }>(
    ({ GET, use: inlineUse }) => [
      inlineUse(async (inner, next) => {
        expectTypeOf(inner.context.permissions).toEqualTypeOf<
          Array<"read" | "write">
        >();
        expectTypeOf(inner.context.session).toEqualTypeOf<{
          userId: number;
        }>();
        return next();
      }),
      GET<{
        query: { page: number };
        response: [200, "json", TodoResponse];
      }>((inner) => {
        expectTypeOf(inner.context.permissions).toEqualTypeOf<
          Array<"read" | "write">
        >();
        expectTypeOf(inner.context.session).toEqualTypeOf<{
          userId: number;
        }>();
        expectTypeOf(inner.validated.query).toEqualTypeOf<{ page: number }>();
        return { id: 1, title: "Todo", completed: false };
      }),
    ],
  );
});

declare const routeSource: LoadedRouteSource<ParameterizedMiddleware>;
declare const event: H3Event;

test("api template modules expose typed contracts", () => {
  type Handler = Parameters<typeof errorHandlerFactory>[0];
  expectTypeOf<Parameters<Handler>[1]>().toEqualTypeOf<H3Event>();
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
  // @ts-expect-error app callback only receives the app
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

  expectTypeOf(routes).toEqualTypeOf<Array<Route<Middleware>>>();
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

  const meta = createMetaparsers(routeSource, event);
  expectTypeOf(meta.method()).toEqualTypeOf<unknown>();
  expectTypeOf(meta.pathname()).toEqualTypeOf<unknown>();
  expectTypeOf(meta.params()).toEqualTypeOf<unknown>();
  expectTypeOf(meta.query()).toEqualTypeOf<unknown>();
  expectTypeOf(meta.headers()).toEqualTypeOf<unknown>();
  expectTypeOf(meta.cookies()).toEqualTypeOf<unknown>();
  const bodies = createBodyparsers(routeSource, event);
  expectTypeOf(bodies.json()).toEqualTypeOf<Promise<unknown>>();
  expectTypeOf(bodies.form()).toEqualTypeOf<Promise<unknown>>();
  expectTypeOf(bodies.raw()).toEqualTypeOf<Promise<unknown>>();

  expectTypeOf(srcUse).toEqualTypeOf<
    Array<
      MiddlewareDefinition<
        ParameterizedMiddleware<Record<string, string>, DefaultContext>
      >
    >
  >();
});
