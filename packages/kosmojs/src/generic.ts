// WARN: keep this file isomorphic! it is loaded from both browser and server.

import type { IncomingMessage } from "node:http";

import { parseCookie } from "cookie";
import { parse, stringify } from "picoquery";

import { createPathBuilder } from "./dispatch";
import { createHost } from "./fetch";
import type {
  ApiRouteSerialized,
  PageRouteSerialized,
  RoutePathMethods,
} from "./types";

// discard body for these status codes
export const BODYLESS_STATUSES = [101, 103, 204, 205, 304];

export const searchParamsOptions: Partial<import("picoquery").Options> = {
  nestingSyntax: "index",
  arrayRepeat: true,
  arrayRepeatSyntax: "bracket",
};

export const parseCookies = (headers: IncomingMessage["headers"]) => {
  return parseCookie((headers.cookie ?? headers.Cookie ?? "") as never);
};

export const parseSearchParams = (url: string | URL) => {
  return parse(
    new URL(url, "http://localhost").search.slice(1),
    searchParamsOptions,
  );
};

export const stringifySearchParams = (
  searchParams: Record<string, unknown>,
) => {
  return stringify(searchParams, searchParamsOptions);
};

export const maybeNumber = (val: unknown) => {
  if (val === undefined || val === null) {
    return val;
  }
  const n = Number(val);
  return Number.isFinite(n) ? n : val;
};

export const maybeBoolean = (val: unknown) => {
  return [true, false, "true", "false"].includes(val as never) //
    ? JSON.parse(val as never)
    : val;
};

export const isJSONContentType = (type: string | undefined) => {
  return type === "application/json" || type?.endsWith("+json");
};

export const join = (...args: Array<unknown>): string => {
  if (args.some((a) => !["string", "number"].includes(typeof a))) {
    console.error(args);
    throw new Error("The path argument must be of type string or number");
  }
  return normalizePath(args.join("/"));
};

// collapse repeated slashes, keeping a leading "scheme://" intact;
// drop the separator before optional/splat route groups,
// they carry their own leading slash: "/{/:id}" -> "{/:id}";
// drop a trailing slash unless it is the whole path;
export const normalizePath = (path: string) => {
  return path
    .replace(/(^[a-z][a-z\d+.-]*:\/\/)|\/{2,}/gi, (_, scheme) => scheme || "/")
    .replace(/\/(?=\{\/)/g, "")
    .replace(/(?<=[^/])\/$/, "");
};

export const createRoutePathMethods = <ParamsT extends readonly unknown[]>(
  base: string,
  route: ApiRouteSerialized | PageRouteSerialized,
): RoutePathMethods<ParamsT> => {
  const pathBuilder = createPathBuilder(join(base, route.pathPattern));

  const paramsMapper: RoutePathMethods<ParamsT>["paramsMapper"] = (
    params,
    opt,
  ) => {
    return Array.isArray(params)
      ? Object.fromEntries(
          route.params.flatMap(({ name }, i) => {
            const coerceNumbers = opt?.coerceNumbers
              ? route.numericProperties.params.includes(name)
              : false;
            if (Array.isArray(params[i])) {
              return [
                [
                  name,
                  coerceNumbers
                    ? params[i].map((v) => maybeNumber(v))
                    : params[i].map(String),
                ],
              ];
            }
            if (params[i] !== undefined) {
              return [
                [
                  name,
                  coerceNumbers //
                    ? maybeNumber(params[i])
                    : String(params[i]),
                ],
              ];
            }
            return [];
          }),
        )
      : {};
  };

  const createParamsEntries: RoutePathMethods<ParamsT>["createParamsEntries"] =
    (params) => {
      const keys = route.params.map(({ name }) => name);
      return [keys, keys.map((key) => params[key])];
    };

  const pathFromParamsMap = (paramsMap: Record<string, unknown>) => {
    try {
      /**
       * optional groups carry their own leading slash ("{/:id}"),
       * so the compiled output can contain "//",
       * or be empty for a root optional route with no params;
       * join() normalizes both, anchored at "/"
       * */
      return join("/", pathBuilder(paramsMap));
    } catch (error) {
      console.error(`❗ERROR: Failed building path for ${route.name}`);
      throw error;
    }
  };

  const pathFromParamsTuple: RoutePathMethods<ParamsT>["pathFromParamsTuple"] =
    (params) => {
      return pathFromParamsMap(paramsMapper(params as never));
    };

  const formatPath = (
    abs: string,
    query?: Record<string, unknown>,
    opt?: { prefix?: boolean | string },
  ) => {
    const rel =
      base === "/" //
        ? abs
        : abs.slice(base.length) || "/";

    const path =
      opt?.prefix === false
        ? rel
        : typeof opt?.prefix === "string"
          ? join(opt.prefix, rel)
          : abs;

    return query //
      ? [path, stringifySearchParams(query)].join("?")
      : path;
  };

  const createPath = ((params, query, opt) => {
    const paramsMap = Object.fromEntries(
      route.params.flatMap(({ name }): Array<[string, unknown]> => {
        const value = params[name];
        if (value === undefined) {
          return [];
        }
        if (Array.isArray(value)) {
          return [[name, value.map(String)]];
        }
        return [[name, String(value)]];
      }),
    );
    return formatPath(pathFromParamsMap(paramsMap), query, opt);
  }) as RoutePathMethods<ParamsT>["createPath"];

  const path = ((params, query, opt) => {
    return formatPath(pathFromParamsTuple(params as ParamsT), query, opt);
  }) as RoutePathMethods<ParamsT>["path"];

  const createHref = ((host, ...args) => {
    return createHost(host) + createPath(...args);
  }) as RoutePathMethods<ParamsT>["createHref"];

  const href = ((host, ...args) => {
    return createHost(host) + path(...args);
  }) as RoutePathMethods<ParamsT>["href"];

  return {
    paramsMapper,
    createParamsEntries,
    pathFromParamsMap,
    pathFromParamsTuple,
    createPath,
    path,
    createHref,
    href,
  };
};
