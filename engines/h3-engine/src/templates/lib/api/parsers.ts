import { type H3Event, readBody } from "h3";

import {
  parseCookies,
  parseSearchParams,
  type RequestBodyTarget,
  type RequestMetadataParser,
} from "@kosmojs/core";
import {
  createParamsNormalizers,
  type LoadedRouteSource,
} from "@kosmojs/core/api";

import type { ParameterizedMiddleware } from "../api";

export const createMetaparsers: (
  routeSource: LoadedRouteSource<ParameterizedMiddleware>,
  ctx: H3Event,
) => Record<RequestMetadataParser, () => unknown> = (routeSource, ctx) => {
  const {
    //
    normalizeParams,
    normalizeSearchParams,
  } = createParamsNormalizers<ParameterizedMiddleware>(routeSource);

  return {
    method() {
      return ctx.req.method;
    },

    pathname() {
      return ctx.url.pathname;
    },

    params() {
      return normalizeParams(ctx.url.pathname);
    },

    query() {
      return normalizeSearchParams(
        parseSearchParams(ctx.url ?? ""),
        ctx.req.method,
      );
    },

    headers() {
      return Object.fromEntries(ctx.req.headers);
    },

    cookies() {
      return parseCookies(Object.fromEntries(ctx.req.headers));
    },
  };
};

export const createBodyparsers: (
  _routeSource: LoadedRouteSource<ParameterizedMiddleware>,
  ctx: H3Event,
) => Record<RequestBodyTarget, () => Promise<unknown>> = (
  _routeSource,
  ctx,
) => {
  return {
    json() {
      return ctx.req.json();
    },

    form() {
      return readBody(ctx, { type: "formData" });
    },

    raw() {
      return ctx.req.text();
    },
  };
};
