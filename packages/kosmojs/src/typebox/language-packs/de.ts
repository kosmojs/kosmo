import type { ValidationLanguagePack } from "../types";

const messages: ValidationLanguagePack = {
  // Generic messages

  PROPERTY: "Eigenschaft",
  PROPERTIES: "Eigenschaften",

  ALLOWED_VALUES: "die zulässigen Werte",
  FOUND_N_DUPLICATES: " (%d%s doppelt gefunden)",

  VALIDATION_PASSED: "Validierung erfolgreich",
  VALIDATION_FAILED_PREFIX: "",

  ERROR_SUMMARY: "%d%s Validierungsfehler, betroffene Feldzahl: %d%s",
  PLURAL_SUFFIX: "",

  FIRST: "erste",
  SECOND: "zweite",
  THIRD: "dritte",
  FOURTH: "vierte",
  FIFTH: "fünfte",

  // Error messages

  // Type validation
  TYPE_INVALID: "muss %s sein",

  // String validation
  STRING_MIN_LENGTH: "muss mindestens %d%s Zeichen lang sein",
  STRING_MAX_LENGTH: "darf höchstens %d%s Zeichen lang sein",
  STRING_PATTERN: "muss dem erforderlichen Muster entsprechen",
  STRING_FORMAT: `muss dem Format "%s" entsprechen`,
  STRING_FORMAT_EMAIL: "muss eine gültige E-Mail-Adresse sein",
  STRING_FORMAT_DATE: "muss ein gültiges Datum sein",
  STRING_FORMAT_DATETIME: "muss ein gültiger Datum-Zeit-Wert sein",
  STRING_FORMAT_TIME: "muss eine gültige Uhrzeit sein",
  STRING_FORMAT_URI: "muss eine gültige URI sein",
  STRING_FORMAT_URL: "muss eine gültige URL sein",
  STRING_FORMAT_UUID: "muss eine gültige UUID sein",
  STRING_FORMAT_IPV4: "muss eine gültige IPv4-Adresse sein",
  STRING_FORMAT_IPV6: "muss eine gültige IPv6-Adresse sein",
  STRING_FORMAT_HOSTNAME: "muss ein gültiger Hostname sein",
  STRING_FORMAT_JSON_POINTER: "muss ein gültiger JSON-Pointer sein",
  STRING_FORMAT_REGEX: "muss ein gültiger regulärer Ausdruck sein",

  // Number validation
  NUMBER_MINIMUM: "muss %s %s sein",
  NUMBER_MAXIMUM: "muss %s %s sein",
  NUMBER_EXCLUSIVE_MINIMUM: "muss %s %s sein",
  NUMBER_EXCLUSIVE_MAXIMUM: "muss %s %s sein",
  NUMBER_MULTIPLE_OF: "muss ein Vielfaches von %s sein",

  // Array validation
  ARRAY_MIN_ITEMS: "muss mindestens %d%s Einträge enthalten",
  ARRAY_MAX_ITEMS: "darf höchstens %d%s Einträge enthalten",
  ARRAY_UNIQUE_ITEMS: "darf keine doppelten Einträge enthalten%s",
  ARRAY_CONTAINS: "muss mindestens %d%s gültige Einträge enthalten",
  ARRAY_MIN_CONTAINS:
    "muss mindestens %d%s Einträge mit den Kriterien enthalten",
  ARRAY_MAX_CONTAINS:
    "darf höchstens %d%s Einträge mit den Kriterien enthalten",
  ARRAY_PREFIX_ITEMS: "Tupelstruktur ist ungültig",
  ARRAY_ITEMS: "Array-Einträge sind ungültig",
  ARRAY_UNEVALUATED_ITEMS: "darf keine unbewerteten Einträge enthalten",

  // Tuple-specific
  TUPLE_MIN_ITEMS: "Tupel muss mindestens %d%s Elemente enthalten",
  TUPLE_MAX_ITEMS: "Tupel darf höchstens %d%s Elemente enthalten",

  // Object validation
  OBJECT_REQUIRED: "erforderliche %s fehlen: %s",
  OBJECT_ADDITIONAL_PROPERTIES: `darf keine zusätzliche Eigenschaft "%s" enthalten`,
  OBJECT_MIN_PROPERTIES: "muss mindestens %d %s haben",
  OBJECT_MAX_PROPERTIES: "darf höchstens %d %s haben",
  OBJECT_PROPERTY_NAMES: `Eigenschaftsname "%s" ist ungültig`,
  OBJECT_DEPENDENCIES: "erfordert %s, wenn vorhanden",
  OBJECT_UNEVALUATED_PROPERTIES: `darf keine unbewertete Eigenschaft "%s" enthalten`,

  // Enum and const
  ENUM_MISMATCH: "muss einer der folgenden Werte sein: %s",
  CONST_MISMATCH: "muss gleich %s sein",

  // Conditional
  CONDITIONAL_IF: "entspricht nicht dem bedingten Schema",
  CONDITIONAL_THEN: `entspricht nicht der "then"-Schema-Bedingung`,
  CONDITIONAL_ELSE: `entspricht nicht der "else"-Schema-Bedingung`,

  // Composition
  COMPOSITION_ONE_OF:
    "muss genau einem Schema entsprechen (aktuell übereinstimmend: %d)",
  COMPOSITION_ANY_OF: "muss mindestens einem Schema entsprechen",
  COMPOSITION_ALL_OF: "muss allen Schemas entsprechen",
  COMPOSITION_NOT: "darf dem Schema nicht entsprechen",

  // Content
  CONTENT_DISCRIMINATOR: `Diskriminator-Eigenschaft "%s" hat einen ungültigen Wert`,
  CONTENT_ENCODING: `Inhaltskodierung "%s" ist ungültig`,
  CONTENT_MEDIA_TYPE: `Inhaltstyp "%s" ist ungültig`,

  // Custom keywords
  CUSTOM_RANGE: "muss zwischen %s und %s liegen",
  CUSTOM_EXCLUSIVE_RANGE: "muss strikt zwischen %s und %s liegen",
  CUSTOM_REGEXP: "muss dem regulären Ausdrucksmuster entsprechen",
  CUSTOM_DYNAMIC_DEFAULTS:
    "dynamischer Standardwert konnte nicht angewendet werden",
  CUSTOM_SELECT: "entspricht keinem der ausgewählten Fälle",
  CUSTOM_TRANSFORM: "Transformation fehlgeschlagen",
  CUSTOM_UNIQUE_ITEM_PROPERTIES: "muss eindeutige Werte für %s haben: %s",

  // Fallback
  UNKNOWN: `Validierung ist für das Schlüsselwort "%s" fehlgeschlagen`,
};

export default messages;
