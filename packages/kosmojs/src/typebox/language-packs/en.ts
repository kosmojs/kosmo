import type { ValidationLanguagePack } from "../types";

const messages: ValidationLanguagePack = {
  // Generic messages

  PROPERTY: "property",
  PROPERTIES: "properties",

  ALLOWED_VALUES: "the allowed values",
  FOUND_N_DUPLICATES: " (found %d duplicate%s)",

  VALIDATION_PASSED: "Validation Passed",
  VALIDATION_FAILED_PREFIX: "",

  ERROR_SUMMARY: "%d validation error%s found across %d field%s",
  PLURAL_SUFFIX: "s",

  FIRST: "first",
  SECOND: "second",
  THIRD: "third",
  FOURTH: "fourth",
  FIFTH: "fifth",

  // Error messages

  // Type validation
  TYPE_INVALID: "must be %s",

  // String validation
  STRING_MIN_LENGTH: "must be at least %d character%s long",
  STRING_MAX_LENGTH: "must not exceed %d character%s",
  STRING_PATTERN: "must match the required pattern",
  STRING_FORMAT: `must match format "%s"`,
  STRING_FORMAT_EMAIL: "must be a valid email address",
  STRING_FORMAT_DATE: "must be a valid date",
  STRING_FORMAT_DATETIME: "must be a valid date-time",
  STRING_FORMAT_TIME: "must be a valid time",
  STRING_FORMAT_URI: "must be a valid URI",
  STRING_FORMAT_URL: "must be a valid URL",
  STRING_FORMAT_UUID: "must be a valid UUID",
  STRING_FORMAT_IPV4: "must be a valid IPv4 address",
  STRING_FORMAT_IPV6: "must be a valid IPv6 address",
  STRING_FORMAT_HOSTNAME: "must be a valid hostname",
  STRING_FORMAT_JSON_POINTER: "must be a valid JSON pointer",
  STRING_FORMAT_REGEX: "must be a valid regular expression",

  // Number validation
  NUMBER_MINIMUM: "must be %s %s",
  NUMBER_MAXIMUM: "must be %s %s",
  NUMBER_EXCLUSIVE_MINIMUM: "must be %s %s",
  NUMBER_EXCLUSIVE_MAXIMUM: "must be %s %s",
  NUMBER_MULTIPLE_OF: "must be a multiple of %s",

  // Array validation
  ARRAY_MIN_ITEMS: "must have at least %d item%s",
  ARRAY_MAX_ITEMS: "must not have more than %d item%s",
  ARRAY_UNIQUE_ITEMS: "must not have duplicate items%s",
  ARRAY_CONTAINS: "must contain at least %d valid item%s",
  ARRAY_MIN_CONTAINS: "must contain at least %d item%s matching the criteria",
  ARRAY_MAX_CONTAINS:
    "must contain no more than %d item%s matching the criteria",
  ARRAY_PREFIX_ITEMS: "tuple structure is invalid",
  ARRAY_ITEMS: "array items are invalid",
  ARRAY_UNEVALUATED_ITEMS: "should not have unevaluated items",

  // Tuple-specific
  TUPLE_MIN_ITEMS: "tuple must have at least %d element%s",
  TUPLE_MAX_ITEMS: "tuple must not have more than %d element%s",

  // Object validation
  OBJECT_REQUIRED: "missing required %s: %s",
  OBJECT_ADDITIONAL_PROPERTIES: `should not have additional property "%s"`,
  OBJECT_MIN_PROPERTIES: "must have at least %d %s",
  OBJECT_MAX_PROPERTIES: "must not have more than %d %s",
  OBJECT_PROPERTY_NAMES: `property name "%s" is invalid`,
  OBJECT_DEPENDENCIES: "requires %s when present",
  OBJECT_UNEVALUATED_PROPERTIES: `should not have unevaluated property "%s"`,

  // Enum and const
  ENUM_MISMATCH: "must be one of: %s",
  CONST_MISMATCH: "must be equal to %s",

  // Conditional
  CONDITIONAL_IF: "does not match the conditional schema",
  CONDITIONAL_THEN: `does not satisfy the "then" schema condition`,
  CONDITIONAL_ELSE: `does not satisfy the "else" schema condition`,

  // Composition
  COMPOSITION_ONE_OF: "must match exactly one schema (currently matches %d)",
  COMPOSITION_ANY_OF: "must match at least one schema",
  COMPOSITION_ALL_OF: "must match all schemas",
  COMPOSITION_NOT: "must not match the schema",

  // Content
  CONTENT_DISCRIMINATOR: `discriminator property "%s" has invalid value`,
  CONTENT_ENCODING: `content encoding "%s" is invalid`,
  CONTENT_MEDIA_TYPE: `content media type "%s" is invalid`,

  // Custom keywords
  CUSTOM_RANGE: "must be within the range %s to %s",
  CUSTOM_EXCLUSIVE_RANGE: "must be strictly within the range %s to %s",
  CUSTOM_REGEXP: "must match the regular expression pattern",
  CUSTOM_DYNAMIC_DEFAULTS: "failed to apply dynamic default value",
  CUSTOM_SELECT: "does not match any of the selected cases",
  CUSTOM_TRANSFORM: "transformation failed",
  CUSTOM_UNIQUE_ITEM_PROPERTIES: "must have unique values for %s: %s",

  // Fallback
  UNKNOWN: `validation failed for keyword "%s"`,
};

export default messages;
