import { command } from "virtual:kosmo/env";
import type { MiddlewareHandler } from "hono";
import { every } from "hono/combine";

import { createRoutes } from "@kosmojs/core/api";

import type { ParameterizedMiddleware } from ".";
import { createBodyparsers, createMetaparsers } from "./parsers";

import globalMiddleware from "{{ createImport 'api' 'use' }}";
import { routeSources } from "{{ createImport 'libApi' 'routes' }}";

export const routes = createRoutes<ParameterizedMiddleware, MiddlewareHandler>(
  routeSources,
  {
    productionBuild: command === "build",
    createBodyparsers,
    createMetaparsers,
    responseResolver(ctx) {
      return {
        status: ctx.res.status,
        contentType: ctx.res.headers.get("Content-Type"),
        async body() {
          return ctx.res
            .clone()
            .json()
            .catch(() => undefined);
        },
      };
    },
    globalMiddleware: globalMiddleware as never,
    composeMiddleware(chain) {
      return every(...chain);
    },
  },
);
