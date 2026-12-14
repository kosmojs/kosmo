import { maybeBoolean, maybeNumber } from "../generic";
import type { PageValidationSchemas } from "../types/validation";

const coerce = (
  data: Record<string, unknown>,
  numeric: Array<string>,
  boolean: Array<string> = [],
  arrays: Array<string> = [],
) => {
  return Object.fromEntries(
    Object.entries(data).flatMap(([key, value]) => {
      if (value === undefined) {
        return [];
      }

      /**
       * Splat params reach the framework routers as a slash-joined string.
       * The generated schema types them as arrays, so split them before the
       * numeric/boolean passes so element coercion still applies.
       * */
      let normalized = value;

      if (arrays.includes(key) && typeof normalized === "string") {
        normalized = normalized === "" ? [] : normalized.split("/");
      }

      if (numeric.includes(key)) {
        return [
          [
            key,
            Array.isArray(normalized)
              ? normalized.map((e) => maybeNumber(e))
              : maybeNumber(normalized),
          ],
        ];
      }

      if (boolean.includes(key)) {
        return [
          [
            key,
            Array.isArray(normalized)
              ? normalized.map((e) => maybeBoolean(e))
              : maybeBoolean(normalized),
          ],
        ];
      }

      return [[key, normalized]];
    }),
  );
};

/**
 * Coerce the values a page route receives from its router.
 *
 * Params and query arrive as strings (or arrays of strings for splats and repeated query keys).
 * The schema's metadata names the properties typed as `number` or `boolean`, and those are coerced -
 * the same coercion the backend applies to params and query.
 *
 * Does not validate.
 * */
export const coercePageData = (
  schemas: PageValidationSchemas | undefined,
  {
    params,
    query,
  }: {
    params: Record<string, unknown>;
    query: Record<string, unknown>;
  },
): {
  params: Record<string, unknown>;
  query: Record<string, unknown>;
} => {
  const coercedParams = schemas?.params
    ? coerce(
        params,
        schemas.params.numericProperties ?? [],
        schemas.params.booleanProperties ?? [],
        schemas.params.arrayProperties ?? [],
      )
    : params;

  const coercedQuery = schemas?.query
    ? coerce(
        query,
        schemas.query.numericProperties ?? [],
        schemas.query.booleanProperties ?? [],
        schemas.query.arrayProperties ?? [],
      )
    : query;

  return { params: coercedParams, query: coercedQuery };
};

/**
 * Validate the values a page route receives from its router.
 * */
export const validatePage = (
  schemas: PageValidationSchemas | undefined,
  values: {
    params: Record<string, unknown>;
    query: Record<string, unknown>;
  },
): {
  params: Record<string, unknown>;
  query: Record<string, unknown>;
} => {
  const coerced = coercePageData(schemas, values);

  schemas?.params?.validate(coerced.params);
  schemas?.query?.validate(coerced.query);

  return coerced;
};
