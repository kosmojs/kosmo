import { FetchError } from "../errors";
import {
  BODYLESS_STATUSES,
  stringifySearchParams as defaultStringifySearchParams,
  join,
} from "../generic";
import { guessResponseMode } from "./base";
import type { FetchMapper, FetchMethod, HTTPMethod, Options } from "./types";

export * from "./base";
export * from "./types";

/**
 * Main factory function that creates a configured fetch client instance.
 * The transport defaults to the global fetch.
 * SSR builds pass a transport that dispatch into a Hono/Koa app.
 * Hydrating clients pass a transport with dedupe logic.
 * Keeping the factory transport-agnostic keeps server-only modules out of
 * browser bundles.
 * */
export default (opts?: Options): FetchMapper => {
  const { prefix, route, ...factoryOpts } = { ...opts };

  // Factory function that creates HTTP method implementations
  function factory(method: HTTPMethod): FetchMethod {
    return async (...args: Partial<Parameters<FetchMethod>>) => {
      const [path, data, opts] = args;

      const {
        stringifySearchParams = defaultStringifySearchParams,
        transport,
        responseMode,
        ...fetchOpts // Remaining options passed directly to fetch
      } = {
        ...factoryOpts,
        ...opts,
      };

      // Construct URL from path segments
      const url = Array.isArray(path)
        ? join(...(prefix ? [prefix] : []), ...path.flat())
        : join(...(prefix ? [prefix] : []), ...(path ? [path] : []));

      // Normalize headers to Headers instance for consistent API
      const headers = new Headers({
        ...(data?.headers instanceof Headers
          ? Object.fromEntries(data.headers.entries()) // Convert Headers to plain object
          : data?.headers), // Use as-is if already a plain object
      });

      let contentType: string | undefined;
      let body: unknown;

      // Handle different data types for request body
      if (data?.json) {
        contentType = "application/json";
        body = JSON.stringify(data.json);
      } else if (data?.form) {
        if (data.form instanceof FormData) {
          // let fetch set Content-Type, with boundary etc.
          body = data.form;
        } else {
          contentType = "application/x-www-form-urlencoded";
          body = stringifySearchParams(data.form as never);
        }
      } else if (data?.raw) {
        // no Content-Type needed
        body = data.raw;
      }

      if (contentType && !headers.get("Content-Type")) {
        headers.set("Content-Type", contentType);
      }

      // Prepare fetch configuration
      const config = {
        ...fetchOpts,
        method,
        headers,
        // Only include body for non-bodyless methods
        ...(["GET", "DELETE"].includes(method) ? {} : { body }),
      };

      const searchParams = data?.query
        ? `?${stringifySearchParams(data.query as never)}`
        : "";

      const parseResponse = async (response: Response) => {
        if (responseMode === "raw") {
          return {
            response,
            body: response,
          };
        }

        if (
          response.body === null ||
          BODYLESS_STATUSES.includes(response.status)
        ) {
          return {
            response,
            body: undefined,
          };
        }

        const mode = responseMode ?? guessResponseMode(response);

        if (typeof response[mode] !== "function") {
          throw new Error(`Unknown responseMode: "${mode}"`);
        }

        return {
          response,
          body: await response[mode]().catch((e) => e),
        };
      };

      const returnResponse = ({
        body,
        response,
      }: {
        body: unknown;
        response: Response;
      }) => {
        if (response.ok) {
          if (body instanceof Error) {
            // response parsing failed, rethrow
            throw body;
          }
          return body;
        }

        throw new FetchError({
          route: route as never,
          method,
          url: url + searchParams,
          status: response.status,
          statusText: response.statusText,
          response,
          body,
        });
      };

      const finalizeResponse = ({
        body,
        response,
      }: {
        body: unknown;
        response: Response;
      }) => {
        // Error handling runs first so a throwing responseHandler only transforms successful results.
        const result = returnResponse({ body, response });

        return transport?.responseHandler
          ? transport.responseHandler({ body: result, response })
          : result;
      };

      const request = transport
        ? transport
            .requestHandler(url + searchParams, config as never)
            .then(parseResponse)
            .then(finalizeResponse)
        : fetch(url + searchParams, config as never)
            .then(parseResponse)
            .then(returnResponse);

      return request.catch((cause) => {
        if (cause instanceof FetchError) {
          throw cause;
        }
        throw new FetchError({
          route: route as never,
          method,
          url: url + searchParams,
          status: 0,
          cause,
        });
      });
    };
  }

  return {
    GET: factory("GET"),
    POST: factory("POST"),
    PUT: factory("PUT"),
    PATCH: factory("PATCH"),
    DELETE: factory("DELETE"),
  };
};
