import type { TValidationError } from "typebox/error";

import type { ValidationErrorEntry } from "../types";
import {
  TYPEBOX_MESSAGE_CODES as MESSAGE_CODES,
  type TypeboxValidationMessages,
} from "./types";

/**
 * Comprehensive error handler for TypeBox validation errors.
 * Supports most JSON Schema validation keywords and produces human-friendly messages
 * with i18n/l10n support through message code mapping.
 * */
export const errorHandlerFactory = (
  customMessages?: Partial<Record<keyof TypeboxValidationMessages, string>>,
) => {
  const messageMap = (customMessages ?? {}) as Record<
    keyof TypeboxValidationMessages,
    string
  >;

  /**
   * Formats the instancePath into a human-readable field name
   * */
  function formatFieldPath(instancePath: string, schemaPath?: string): string {
    if (!instancePath?.trim?.()) {
      return "root";
    }

    // Check if this is a tuple validation (prefixItems in schemaPath)
    const isTupleItem = schemaPath?.includes("/prefixItems/");

    // Remove leading slash and convert to readable format
    const formatted = instancePath
      .replace(/^\//, "")
      .replace(/\//g, " ➜ ")
      .replace(/(\d+)/g, (match) => {
        const index = Number(match);
        // For tuples, use more readable position labels
        if (isTupleItem) {
          const positions = [
            messageMap[MESSAGE_CODES.FIRST],
            messageMap[MESSAGE_CODES.SECOND],
            messageMap[MESSAGE_CODES.THIRD],
            messageMap[MESSAGE_CODES.FOURTH],
            messageMap[MESSAGE_CODES.FIFTH],
          ];
          return positions[index] //
            ? `(${positions[index]})`
            : `[${match}]`;
        }
        return `[${match}]`;
      })
      .replace(/➜ \[/g, "[")
      .replace(/➜ \(/g, " ");

    return formatted;
  }

  /**
   * Pluralizes a word based on count
   * */
  function pluralize(
    count: number,
    plural: string = messageMap[MESSAGE_CODES.PLURAL_SUFFIX],
  ): string {
    return count === 1 ? "" : plural;
  }

  /**
   * Maps validation error to error code and formats message
   * */
  function getErrorCodeAndMessage(error: TValidationError): {
    code: keyof TypeboxValidationMessages;
    message: string;
  } {
    const { keyword, params, schemaPath } = error;
    const isTupleValidation = schemaPath?.includes("/prefixItems/");

    const defaultMessage = format(messageMap[MESSAGE_CODES.UNKNOWN], keyword);

    const defaultError = {
      code: MESSAGE_CODES.UNKNOWN,
      message:
        "message" in error
          ? typeof error.message === "string"
            ? error.message || defaultMessage
            : JSON.stringify(error.message)
          : defaultMessage,
    };

    switch (keyword) {
      // Type validation
      case "type": {
        const p = params as { type: string };
        return {
          code: MESSAGE_CODES.TYPE_INVALID,
          message: format(messageMap[MESSAGE_CODES.TYPE_INVALID], p.type),
        };
      }

      // String validation
      case "minLength": {
        const p = params as { limit: number };
        return {
          code: MESSAGE_CODES.STRING_MIN_LENGTH,
          message: format(
            messageMap[MESSAGE_CODES.STRING_MIN_LENGTH],
            p.limit,
            pluralize(p.limit),
          ),
        };
      }

      case "maxLength": {
        const p = params as { limit: number };
        return {
          code: MESSAGE_CODES.STRING_MAX_LENGTH,
          message: format(
            messageMap[MESSAGE_CODES.STRING_MAX_LENGTH],
            p.limit,
            pluralize(p.limit),
          ),
        };
      }

      case "pattern":
        return {
          code: MESSAGE_CODES.STRING_PATTERN,
          message: messageMap[MESSAGE_CODES.STRING_PATTERN],
        };

      case "format": {
        const p = params as { format: string };
        const formatMap: Record<string, keyof TypeboxValidationMessages> = {
          email: MESSAGE_CODES.STRING_FORMAT_EMAIL,
          date: MESSAGE_CODES.STRING_FORMAT_DATE,
          "date-time": MESSAGE_CODES.STRING_FORMAT_DATETIME,
          time: MESSAGE_CODES.STRING_FORMAT_TIME,
          uri: MESSAGE_CODES.STRING_FORMAT_URI,
          url: MESSAGE_CODES.STRING_FORMAT_URL,
          uuid: MESSAGE_CODES.STRING_FORMAT_UUID,
          ipv4: MESSAGE_CODES.STRING_FORMAT_IPV4,
          ipv6: MESSAGE_CODES.STRING_FORMAT_IPV6,
          hostname: MESSAGE_CODES.STRING_FORMAT_HOSTNAME,
          "json-pointer": MESSAGE_CODES.STRING_FORMAT_JSON_POINTER,
          regex: MESSAGE_CODES.STRING_FORMAT_REGEX,
        };
        const code = formatMap[p.format] || MESSAGE_CODES.STRING_FORMAT;
        const message = formatMap[p.format]
          ? messageMap[code]
          : format(messageMap[MESSAGE_CODES.STRING_FORMAT], p.format);
        return { code, message };
      }

      // Number validation
      case "minimum": {
        const p = params as { comparison: string; limit: number };
        return {
          code: MESSAGE_CODES.NUMBER_MINIMUM,
          message: format(
            messageMap[MESSAGE_CODES.NUMBER_MINIMUM],
            p.comparison,
            p.limit,
          ),
        };
      }

      case "maximum": {
        const p = params as { comparison: string; limit: number };
        return {
          code: MESSAGE_CODES.NUMBER_MAXIMUM,
          message: format(
            messageMap[MESSAGE_CODES.NUMBER_MAXIMUM],
            p.comparison,
            p.limit,
          ),
        };
      }

      case "exclusiveMinimum": {
        const p = params as { comparison: string; limit: number };
        return {
          code: MESSAGE_CODES.NUMBER_EXCLUSIVE_MINIMUM,
          message: format(
            messageMap[MESSAGE_CODES.NUMBER_EXCLUSIVE_MINIMUM],
            p.comparison,
            p.limit,
          ),
        };
      }

      case "exclusiveMaximum": {
        const p = params as { comparison: string; limit: number };
        return {
          code: MESSAGE_CODES.NUMBER_EXCLUSIVE_MAXIMUM,
          message: format(
            messageMap[MESSAGE_CODES.NUMBER_EXCLUSIVE_MAXIMUM],
            p.comparison,
            p.limit,
          ),
        };
      }

      case "multipleOf": {
        const p = params as { multipleOf: number };
        return {
          code: MESSAGE_CODES.NUMBER_MULTIPLE_OF,
          message: format(
            messageMap[MESSAGE_CODES.NUMBER_MULTIPLE_OF],
            p.multipleOf,
          ),
        };
      }

      // Array validation
      case "minItems": {
        const p = params as { limit: number };
        if (isTupleValidation) {
          return {
            code: MESSAGE_CODES.TUPLE_MIN_ITEMS,
            message: format(
              messageMap[MESSAGE_CODES.TUPLE_MIN_ITEMS],
              p.limit,
              pluralize(p.limit),
            ),
          };
        }
        return {
          code: MESSAGE_CODES.ARRAY_MIN_ITEMS,
          message: format(
            messageMap[MESSAGE_CODES.ARRAY_MIN_ITEMS],
            p.limit,
            pluralize(p.limit),
          ),
        };
      }

      case "maxItems": {
        const p = params as { limit: number };
        if (isTupleValidation) {
          return {
            code: MESSAGE_CODES.TUPLE_MAX_ITEMS,
            message: format(
              messageMap[MESSAGE_CODES.TUPLE_MAX_ITEMS],
              p.limit,
              pluralize(p.limit),
            ),
          };
        }
        return {
          code: MESSAGE_CODES.ARRAY_MAX_ITEMS,
          message: format(
            messageMap[MESSAGE_CODES.ARRAY_MAX_ITEMS],
            p.limit,
            pluralize(p.limit),
          ),
        };
      }

      case "uniqueItems": {
        const p = params as { duplicateItems?: number[] };
        const duplicateCount = p.duplicateItems?.length || 0;
        const suffix = duplicateCount
          ? format(
              messageMap[MESSAGE_CODES.FOUND_N_DUPLICATES],
              duplicateCount,
              pluralize(duplicateCount),
            )
          : "";
        return {
          code: MESSAGE_CODES.ARRAY_UNIQUE_ITEMS,
          message: format(messageMap[MESSAGE_CODES.ARRAY_UNIQUE_ITEMS], suffix),
        };
      }

      case "contains": {
        const p = params as { minContains?: number };
        const minContains = p.minContains || 1;
        return {
          code: MESSAGE_CODES.ARRAY_CONTAINS,
          message: format(
            messageMap[MESSAGE_CODES.ARRAY_CONTAINS],
            minContains,
            pluralize(minContains),
          ),
        };
      }

      case "unevaluatedItems":
        return {
          code: MESSAGE_CODES.ARRAY_UNEVALUATED_ITEMS,
          message: messageMap[MESSAGE_CODES.ARRAY_UNEVALUATED_ITEMS],
        };

      // Object validation
      case "required": {
        const p = params as {
          requiredProperties?: string[];
          missingProperty?: string;
        };
        const missingProps = p.requiredProperties || p.missingProperty;
        if (Array.isArray(missingProps)) {
          const props = missingProps.map((prop) => `"${prop}"`).join(", ");
          const propWord =
            missingProps.length === 1 //
              ? messageMap[MESSAGE_CODES.PROPERTY]
              : messageMap[MESSAGE_CODES.PROPERTIES];
          return {
            code: MESSAGE_CODES.OBJECT_REQUIRED,
            message: format(
              messageMap[MESSAGE_CODES.OBJECT_REQUIRED],
              propWord,
              props,
            ),
          };
        }
        return {
          code: MESSAGE_CODES.OBJECT_REQUIRED,
          message: format(
            messageMap[MESSAGE_CODES.OBJECT_REQUIRED],
            messageMap[MESSAGE_CODES.PROPERTY],
            `"${missingProps}"`,
          ),
        };
      }

      case "additionalProperties": {
        const p = params as { additionalProperties: string[] };
        return {
          code: MESSAGE_CODES.OBJECT_ADDITIONAL_PROPERTIES,
          message: format(
            messageMap[MESSAGE_CODES.OBJECT_ADDITIONAL_PROPERTIES],
            p.additionalProperties.join(", "),
          ),
        };
      }

      case "minProperties": {
        const p = params as { limit: number };
        return {
          code: MESSAGE_CODES.OBJECT_MIN_PROPERTIES,
          message: format(
            messageMap[MESSAGE_CODES.OBJECT_MIN_PROPERTIES],
            p.limit,
            messageMap[
              p.limit === 1 //
                ? MESSAGE_CODES.PROPERTY
                : MESSAGE_CODES.PROPERTIES
            ],
          ),
        };
      }

      case "maxProperties": {
        const p = params as { limit: number };
        return {
          code: MESSAGE_CODES.OBJECT_MAX_PROPERTIES,
          message: format(
            messageMap[MESSAGE_CODES.OBJECT_MAX_PROPERTIES],
            p.limit,
            messageMap[
              p.limit === 1 //
                ? MESSAGE_CODES.PROPERTY
                : MESSAGE_CODES.PROPERTIES
            ],
          ),
        };
      }

      case "propertyNames": {
        const p = params as { propertyNames: string[] };
        return {
          code: MESSAGE_CODES.OBJECT_PROPERTY_NAMES,
          message: format(
            messageMap[MESSAGE_CODES.OBJECT_PROPERTY_NAMES],
            p.propertyNames.join(", "),
          ),
        };
      }

      case "dependencies":
      case "dependentRequired": {
        const p = params as {
          deps?: string | string[];
          dependentRequired?: string | string[];
        };
        const deps = p.deps || p.dependentRequired;
        const depsStr = Array.isArray(deps)
          ? deps.map((d) => `"${d}"`).join(", ")
          : deps;
        return {
          code: MESSAGE_CODES.OBJECT_DEPENDENCIES,
          message: format(
            messageMap[MESSAGE_CODES.OBJECT_DEPENDENCIES],
            depsStr,
          ),
        };
      }

      case "unevaluatedProperties": {
        const p = params as { unevaluatedProperties: string[] };
        return {
          code: MESSAGE_CODES.OBJECT_UNEVALUATED_PROPERTIES,
          message: format(
            messageMap[MESSAGE_CODES.OBJECT_UNEVALUATED_PROPERTIES],
            p.unevaluatedProperties.join(", "),
          ),
        };
      }

      // Enum and const
      case "enum": {
        const p = params as { allowedValues: unknown[] };
        if (Array.isArray(p.allowedValues) && p.allowedValues.length <= 5) {
          const values = p.allowedValues
            .map((v) => JSON.stringify(v))
            .join(", ");
          return {
            code: MESSAGE_CODES.ENUM_MISMATCH,
            message: format(messageMap[MESSAGE_CODES.ENUM_MISMATCH], values),
          };
        }
        return {
          code: MESSAGE_CODES.ENUM_MISMATCH,
          message: format(
            messageMap[MESSAGE_CODES.ENUM_MISMATCH],
            messageMap[MESSAGE_CODES.ALLOWED_VALUES],
          ),
        };
      }

      case "const": {
        const p = params as { allowedValue: unknown };
        return {
          code: MESSAGE_CODES.CONST_MISMATCH,
          message: format(
            messageMap[MESSAGE_CODES.CONST_MISMATCH],
            JSON.stringify(p.allowedValue),
          ),
        };
      }

      // Conditional schemas
      case "if":
        return {
          code: MESSAGE_CODES.CONDITIONAL_IF,
          message: messageMap[MESSAGE_CODES.CONDITIONAL_IF],
        };

      // Composition
      case "oneOf": {
        const p = params as { passingSchemas?: number[] };
        return {
          code: MESSAGE_CODES.COMPOSITION_ONE_OF,
          message: format(
            messageMap[MESSAGE_CODES.COMPOSITION_ONE_OF],
            p.passingSchemas?.length || 0,
          ),
        };
      }

      case "anyOf":
        return {
          code: MESSAGE_CODES.COMPOSITION_ANY_OF,
          message: messageMap[MESSAGE_CODES.COMPOSITION_ANY_OF],
        };

      case "not":
        return {
          code: MESSAGE_CODES.COMPOSITION_NOT,
          message: messageMap[MESSAGE_CODES.COMPOSITION_NOT],
        };

      case "boolean":
        // Schema explicitly set to false - usually for additionalItems in tuples
        if (
          schemaPath?.includes("/items") ||
          schemaPath?.includes("/additionalItems")
        ) {
          return {
            code: MESSAGE_CODES.ARRAY_ITEMS,
            message: messageMap[MESSAGE_CODES.ARRAY_ITEMS],
          };
        }
        return defaultError;

      /**
       * TODO: Periodically check the TypeBox repository for implementation updates.
       * Some validation cases (minContains, prefixItems, etc.) are not yet
       * implemented by TypeBox, so they are commented out below.
       * */

      /**
      case "minContains": {
        const p = params as { limit: number };
        return {
          code: MESSAGE_CODES.ARRAY_MIN_CONTAINS,
          message: format(
            messageMap[MESSAGE_CODES.ARRAY_MIN_CONTAINS],
            p.limit,
            pluralize(p.limit),
          ),
        };
      }

      case "maxContains": {
        const p = params as { limit: number };
        return {
          code: MESSAGE_CODES.ARRAY_MAX_CONTAINS,
          message: format(
            messageMap[MESSAGE_CODES.ARRAY_MAX_CONTAINS],
            p.limit,
            pluralize(p.limit),
          ),
        };
      }

      case "prefixItems":
        return {
          code: MESSAGE_CODES.ARRAY_PREFIX_ITEMS,
          message: messageMap[MESSAGE_CODES.ARRAY_PREFIX_ITEMS],
        };

      case "items":
        return {
          code: MESSAGE_CODES.ARRAY_ITEMS,
          message: messageMap[MESSAGE_CODES.ARRAY_ITEMS],
        };

      case "then":
        return {
          code: MESSAGE_CODES.CONDITIONAL_THEN,
          message: messageMap[MESSAGE_CODES.CONDITIONAL_THEN],
        };

      case "else":
        return {
          code: MESSAGE_CODES.CONDITIONAL_ELSE,
          message: messageMap[MESSAGE_CODES.CONDITIONAL_ELSE],
        };

      case "allOf":
        return {
          code: MESSAGE_CODES.COMPOSITION_ALL_OF,
          message: messageMap[MESSAGE_CODES.COMPOSITION_ALL_OF],
        };

      // Content validation
      case "discriminator": {
        const p = params as { propertyName: string };
        return {
          code: MESSAGE_CODES.CONTENT_DISCRIMINATOR,
          message: format(
            messageMap[MESSAGE_CODES.CONTENT_DISCRIMINATOR],
            p.propertyName,
          ),
        };
      }

      case "contentEncoding": {
        const p = params as { encoding: string };
        return {
          code: MESSAGE_CODES.CONTENT_ENCODING,
          message: format(
            messageMap[MESSAGE_CODES.CONTENT_ENCODING],
            p.encoding,
          ),
        };
      }

      case "contentMediaType": {
        const p = params as { mediaType: string };
        return {
          code: MESSAGE_CODES.CONTENT_MEDIA_TYPE,
          message: format(
            messageMap[MESSAGE_CODES.CONTENT_MEDIA_TYPE],
            p.mediaType,
          ),
        };
      }

      // Custom keywords
      case "range": {
        const p = params as { min?: number; max?: number };
        return {
          code: MESSAGE_CODES.CUSTOM_RANGE,
          message: format(messageMap[MESSAGE_CODES.CUSTOM_RANGE], p.min, p.max),
        };
      }

      case "exclusiveRange": {
        const p = params as { min?: number; max?: number };
        return {
          code: MESSAGE_CODES.CUSTOM_EXCLUSIVE_RANGE,
          message: format(
            messageMap[MESSAGE_CODES.CUSTOM_EXCLUSIVE_RANGE],
            p.min,
            p.max,
          ),
        };
      }

      case "regexp":
        return {
          code: MESSAGE_CODES.CUSTOM_REGEXP,
          message: messageMap[MESSAGE_CODES.CUSTOM_REGEXP],
        };

      case "dynamicDefaults":
        return {
          code: MESSAGE_CODES.CUSTOM_DYNAMIC_DEFAULTS,
          message: messageMap[MESSAGE_CODES.CUSTOM_DYNAMIC_DEFAULTS],
        };

      case "select":
      case "selectCases":
      case "selectDefault":
        return {
          code: MESSAGE_CODES.CUSTOM_SELECT,
          message: messageMap[MESSAGE_CODES.CUSTOM_SELECT],
        };

      case "transform":
        return {
          code: MESSAGE_CODES.CUSTOM_TRANSFORM,
          message: messageMap[MESSAGE_CODES.CUSTOM_TRANSFORM],
        };

      case "uniqueItemProperties": {
        const p = params as { properties?: string[] };
        const props = p.properties || [];
        return {
          code: MESSAGE_CODES.CUSTOM_UNIQUE_ITEM_PROPERTIES,
          message: format(
            messageMap[MESSAGE_CODES.CUSTOM_UNIQUE_ITEM_PROPERTIES],
            messageMap[
              props.length === 1 //
                ? MESSAGE_CODES.PROPERTY
                : MESSAGE_CODES.PROPERTIES
            ],
            props.join(", "),
          ),
        };
      }
    * */

      // Default fallback
      default: {
        return defaultError;
      }
    }
  }

  /**
   * Groups errors by field to avoid duplicate messages
   * */
  function groupErrorsByField(
    errors: TValidationError[],
  ): Map<string, TValidationError[]> {
    const grouped = new Map<string, TValidationError[]>();

    for (const error of errors) {
      const field = error.instancePath;
      if (!grouped.has(field)) {
        grouped.set(field, []);
      }
      grouped.get(field)?.push(error);
    }

    return grouped;
  }

  /**
   * Prioritizes errors to show the most important one per field
   * */
  function prioritizeErrors(errors: TValidationError[]): TValidationError {
    // Priority order: required > type > format > const/enum > other constraints
    const priority: Record<string, number> = {
      required: 1,
      type: 2,
      format: 3,
      const: 4,
      enum: 4,
      pattern: 5,
      minimum: 6,
      maximum: 6,
      exclusiveMinimum: 6,
      exclusiveMaximum: 6,
      minLength: 6,
      maxLength: 6,
      minItems: 6,
      maxItems: 6,
      minProperties: 6,
      maxProperties: 6,
    };

    return errors.sort((a, b) => {
      const aPriority = priority[a.keyword] || 99;
      const bPriority = priority[b.keyword] || 99;
      return aPriority - bPriority;
    })[0];
  }

  /**
   * A failed union of literals arrives as one `anyOf` error plus one `const` error per branch,
   * all at the same instancePath.
   * Collapse them into a single synthetic `enum` error so the message reflects the whole union.
   * */
  function collapseLiteralUnion(
    fieldErrors: TValidationError[],
  ): TValidationError[] {
    const anyOfError = fieldErrors.find((e) => e.keyword === "anyOf");
    if (!anyOfError) {
      return fieldErrors;
    }
    const branchConsts = fieldErrors.filter((e) => {
      return e.keyword === "const"
        ? e.schemaPath.startsWith(`${anyOfError.schemaPath}/anyOf/`)
        : false;
    });
    // bail unless EVERY sibling is a const branch of this anyOf -
    // mixed unions (literal | object) keep their current behavior
    if (
      !branchConsts.length ||
      fieldErrors.length !== branchConsts.length + 1
    ) {
      return fieldErrors;
    }
    return [
      {
        ...anyOfError,
        keyword: "enum",
        params: {
          allowedValues: branchConsts.map(
            (e) => (e.params as never)["allowedValue"],
          ),
        },
      },
    ];
  }

  // ============================================================================
  // Public API
  // ============================================================================

  /**
   * Main function to format validation errors
   * */
  function formatValidationErrors(
    errors: TValidationError[],
    options: {
      groupByField?: boolean;
      singleError?: boolean;
    } = {},
  ): Array<ValidationErrorEntry> {
    if (!errors?.length) {
      return [];
    }

    const { groupByField = true, singleError = false } = options;

    if (singleError) {
      // Return only the first error
      const error = errors[0];
      const { code, message } = getErrorCodeAndMessage(error);
      return [
        {
          keyword: error.keyword,
          path: formatFieldPath(error.instancePath, error.schemaPath),
          message,
          code,
          params: error.params,
        },
      ];
    }

    if (groupByField) {
      // Group errors by field and return one error per field
      const grouped = groupErrorsByField(errors);
      const formatted: ValidationErrorEntry[] = [];

      for (const [_, fieldErrors] of grouped) {
        const prioritized = prioritizeErrors(collapseLiteralUnion(fieldErrors));
        const { code, message } = getErrorCodeAndMessage(prioritized);
        formatted.push({
          keyword: prioritized.keyword,
          path: formatFieldPath(
            prioritized.instancePath,
            prioritized.schemaPath,
          ),
          message,
          code,
          params: prioritized.params,
        });
      }

      return formatted;
    }

    // Return all errors
    return errors.map((error) => {
      const { code, message } = getErrorCodeAndMessage(error);
      return {
        keyword: error.keyword,
        path: formatFieldPath(error.instancePath, error.schemaPath),
        message,
        code,
        params: error.params,
      };
    });
  }

  /**
   * Formats errors into a single human-readable message
   * */
  function formatValidationErrorMessage(
    errors: TValidationError[],
    options: {
      prefix?: string;
      separator?: string;
      includeField?: boolean;
    } = {},
  ): string {
    const {
      prefix = messageMap[MESSAGE_CODES.VALIDATION_FAILED_PREFIX],
      separator = "; ",
      includeField = true,
    } = options;

    const formatted = formatValidationErrors(errors, { groupByField: true });

    const messageList = formatted.map((error) => {
      if (includeField && error.path !== "root") {
        return `${error.path}: ${error.message}`;
      }
      return error.message;
    });

    return `${prefix}${prefix ? " " : ""}${messageList.join(separator)}`;
  }

  /**
   * Gets a simple error summary for quick feedback
   * */
  function getErrorSummary(errors: TValidationError[]): string {
    if (!errors?.length) {
      return messageMap[MESSAGE_CODES.VALIDATION_PASSED];
    }

    const uniqueFields = new Set(errors.map((e) => e.instancePath));
    const fieldCount = uniqueFields.size;

    if (fieldCount === 1) {
      const error = errors[0];
      const { message } = getErrorCodeAndMessage(error);
      const field = formatFieldPath(error.instancePath, error.schemaPath);
      return field === "root" ? message : `${field}: ${message}`;
    }

    return format(
      messageMap[MESSAGE_CODES.ERROR_SUMMARY],
      errors.length,
      pluralize(errors.length),
      fieldCount,
      pluralize(fieldCount),
    );
  }

  return {
    formatValidationErrors,
    formatValidationErrorMessage,
    getErrorSummary,
  };
};

/**
 * Standalone format function for browser builds.
 * Avoids importing node:util to keep bundle size small and browser-compatible.
 * Supports: %s (string), %d (number), %i (integer), %f (float), %% (literal %)
 * */
const format = (fmt: string, ...args: unknown[]): string => {
  const argsIterator = args[Symbol.iterator]();

  // Handle format specifiers
  const str = String(fmt).replace(/%[sdif%]/g, (match) => {
    if (match === "%%") {
      return "%";
    }

    const next = argsIterator.next();

    if (next.done) {
      return match;
    }

    const arg = next.value;

    switch (match) {
      case "%s": // String
        return String(arg);
      case "%d": // Number
        return String(Number(arg));
      case "%i": // Integer
        return String(parseInt(String(arg), 10));
      case "%f": // Float
        return String(parseFloat(String(arg)));
      default:
        return match;
    }
  });

  // Templates may omit a placeholder they do not need; never append leftover arguments
  return str;
};
