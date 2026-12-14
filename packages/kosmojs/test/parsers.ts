import type { RequestBodyTarget, RequestMetadataParser } from "#/types";

type Metaparsers = Record<RequestMetadataParser, () => unknown>;

type Bodyparsers = Record<
  RequestBodyTarget,
  (opt?: unknown) => Promise<unknown>
>;

/**
 * Test harness parsers.
 *
 * Production routes always receive a complete `metaparser` and `bodyparser`
 * from the context-extension edge middleware, whether or not the route has validation schemas.
 * The harness mirrors that: these are always present.
 * */
export const createMetaparsers = (
  overrides: Partial<Metaparsers> = {},
): Metaparsers => {
  return {
    method: () => "GET",
    pathname: () => "/api/demo",
    params: () => ({}),
    query: () => ({}),
    headers: () => ({}),
    cookies: () => ({}),
    ...overrides,
  };
};

export const createBodyparsers = (
  overrides: Partial<Bodyparsers> = {},
): Bodyparsers => {
  return {
    json: async () => ({}),
    form: async () => ({}),
    raw: async () => "",
    ...overrides,
  };
};
