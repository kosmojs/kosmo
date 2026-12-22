import { H3 } from "h3";
import {
  HTTPMethods,
  type LoadedRouteSource,
  type MiddlewareDefinition,
  resolveRoutes,
} from "kosmojs/api";

import {
  defineRoute,
  type ParameterizedEvent,
  type ParameterizedMiddleware,
  use,
} from "#/templates/lib/api";
import {
  createBodyparsers,
  createMetaparsers,
} from "#/templates/lib/api/parsers";

export {
  defineRoute,
  type ParameterizedEvent,
  type ParameterizedMiddleware,
  use,
};

export const defaultMethods = Object.keys(HTTPMethods);

export const middlewareStackBuilder = (
  a: Array<Partial<LoadedRouteSource<ParameterizedMiddleware>>>,
  b?: {
    globalMiddleware?: Array<MiddlewareDefinition<ParameterizedMiddleware>>;
  },
) => {
  return resolveRoutes<ParameterizedMiddleware, ParameterizedMiddleware>(
    a.map((e) => {
      return {
        name: "",
        path: "",
        pathPattern: "",
        file: "",
        params: [],
        numericProperties: { params: [], query: {} },
        booleanProperties: { query: {} },
        cascadingMiddleware: [],
        definitionItems: defineRoute(({ GET }) => [
          GET(async function get() {}),
        ]) as never,
        validationSchemas: {
          params: {
            validate: () => true,
            check: () => true,
            errors: () => [],
            errorMessage: () => "",
            errorSummary: () => "",
          },
        },
        ...(e as Partial<LoadedRouteSource<ParameterizedMiddleware>>),
      };
    }),
    {
      productionBuild: false,
      createMetaparsers,
      createBodyparsers,
      responseResolver() {
        return { status: 200, contentType: "", body: async () => {} };
      },
      globalMiddleware: b?.globalMiddleware || [],
    },
  );
};

type Payload = Partial<{
  path: string;
  json: unknown;
  form: Record<string, unknown> | FormData;
  raw: Buffer | string;
}>;

export const runMiddleware = async <T = any>(
  middleware: Array<
    (ctx: T, next: () => Promise<void> | void) => Promise<unknown> | unknown
  >,
  { path = "/", ...payload }: Payload,
) => {
  const app = new H3();

  for (const fn of middleware) {
    app.use(fn as never);
  }

  const requestInit = (): RequestInit => {
    if (!Object.keys(payload).length) {
      return {
        method: "GET",
      };
    }

    const { json, form, raw } = payload;

    if (form instanceof FormData) {
      return {
        method: "POST",
        body: form,
      };
    }

    let contentType: string | undefined;
    let body: unknown;

    if (json !== undefined) {
      contentType = "application/json";
      if (Buffer.isBuffer(json)) {
        body = json;
      } else {
        body = JSON.stringify(json);
      }
    } else if (form) {
      contentType = "application/x-www-form-urlencoded";
      body = new URLSearchParams(form as never).toString();
    } else if (raw) {
      contentType = "application/octet-stream";
      body = raw;
    }

    const headers: Record<string, string> = {};

    if (contentType) {
      headers["content-type"] = contentType;
    }

    return {
      method: "POST",
      headers,
      body: body as never,
    };
  };

  return app.request(path, requestInit());
};
