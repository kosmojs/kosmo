import { parseCookie } from "cookie";
import type { TSchema } from "typebox";
import { Compile } from "typebox/compile";
import { Settings } from "typebox/system";
import Value from "typebox/value";

import { ValidationError } from "../errors";
import type {
  JsonSchema,
  TypeboxSettings,
  ValidationSchema,
  ValidationTarget,
} from "../types";
import { default as defaultCustomTypes } from "./custom-types";
import { errorHandlerFactory } from "./error-handler";
import type {
  LangsUnion,
  MessagesObject,
  ValidationLanguageInput,
  ValidationMessages,
} from "./types";

export * from "./types";

export const createValidationSchemaFactory = ({
  settings,
  customTypes = defaultCustomTypes,
  messages,
  getCookie = defaultGetCookie,
}: {
  settings?: TypeboxSettings;
  customTypes?: Record<string, TSchema>;
  messages?: ValidationMessages;
  getCookie?: () => string | Record<string, string> | undefined;
}) => {
  Settings.Set({
    exactOptionalPropertyTypes: true,
    ...settings,
  });

  /**
   * The schema with the custom types in place: a type the runtime supplies
   * (Date, File, Blob, Buffer, ArrayBuffer, or one added in setup)
   * stays a `{ $ref: "<name>" }` at build time and is replaced here.
   * A `$ref` still pointing nowhere is a type that could not be resolved,
   * and would reject every value - it fails here, naming the route and the type.
   * */
  const resolveCustomTypes = (
    schema: JsonSchema,
    { target, route }: { target: string; route: string },
  ): TSchema => {
    const visit = (node: unknown, scope: ReadonlySet<string>): unknown => {
      if (Array.isArray(node)) {
        return node.map((e) => visit(e, scope));
      }

      if (!isObject(node)) {
        return node;
      }

      const defs = isObject(node.$defs)
        ? new Set([...scope, ...Object.keys(node.$defs)])
        : scope;

      if (typeof node.$ref === "string" && !defs.has(node.$ref)) {
        const replacement = customTypes[node.$ref];
        if (!replacement) {
          throw new Error(
            `${route}: the ${target} schema references "${node.$ref}", a type that could not be resolved`,
          );
        }
        const { $ref, ...options } = node;
        return Object.keys(options).length
          ? { ...replacement, ...options }
          : replacement;
      }

      return Object.fromEntries(
        Object.entries(node).map(([k, v]) => [k, visit(v, defs)]),
      );
    };

    return visit(schema, new Set()) as TSchema;
  };

  const cookie = messages?.cookie ?? "lang";

  const messagePacks = new Map<LangsUnion, MessagesObject>();

  for (const [language, value] of Object.entries(messages ?? {})) {
    if (
      language === "default" ||
      language === "cookie" ||
      !value ||
      typeof value !== "object"
    ) {
      continue;
    }
    messagePacks.set(
      language as LangsUnion,
      Object.fromEntries(
        Object.entries(value).filter(([, message]) => {
          return typeof message === "string";
        }),
      ),
    );
  }

  const isLanguage = (value: unknown): value is LangsUnion => {
    return typeof value === "string" && messagePacks.has(value as LangsUnion);
  };

  const fallback: LangsUnion = isLanguage(messages?.default)
    ? messages.default
    : isLanguage("en")
      ? "en"
      : (messagePacks.keys().next().value ?? "en");

  const handlers = new Map<
    LangsUnion,
    ReturnType<typeof errorHandlerFactory>
  >();

  for (const [language, pack] of messagePacks) {
    handlers.set(language, errorHandlerFactory(pack));
  }

  const handlerFor = (language?: ValidationLanguageInput) => {
    const resolved = resolveLanguage(language, {
      cookie,
      fallback,
      getCookie,
      isLanguage,
    });

    const handler = handlers.get(resolved) ?? handlers.get(fallback);

    if (!handler) {
      throw new Error(
        "No validation language pack configured - set validation.messages in kosmo.config.ts",
      );
    }

    return handler;
  };

  return (
    jsonSchema: JsonSchema,
    { target, route }: { target: ValidationTarget | "params"; route: string },
  ): ValidationSchema => {
    const schema = resolveCustomTypes(jsonSchema, { target, route });
    const compiledSchema = Compile(schema);
    const getSchemaErrors = (data: unknown) => Value.Errors(schema, data);
    return {
      check(data) {
        return compiledSchema.Check(data);
      },
      errors(data, language) {
        return handlerFor(language).formatValidationErrors(
          getSchemaErrors(data),
        );
      },
      errorMessage(data, language) {
        return handlerFor(language).formatValidationErrorMessage(
          getSchemaErrors(data),
        );
      },
      errorSummary(data, language) {
        return handlerFor(language).getErrorSummary(getSchemaErrors(data));
      },
      validate(data, language) {
        if (!this.check(data)) {
          const handler = handlerFor(language);
          const errors = getSchemaErrors(data);
          throw new ValidationError([
            target,
            {
              errors: handler.formatValidationErrors(errors),
              errorMessage: handler.formatValidationErrorMessage(errors),
              errorSummary: handler.getErrorSummary(errors),
              route,
              data,
            },
          ]);
        }
      },
    };
  };
};

const isObject = (value: unknown): value is JsonSchema => {
  return Boolean(value) && typeof value === "object";
};

const cookieValue = (
  source: string | Record<string, string> | undefined,
  name: string,
) => {
  if (!source) {
    return undefined;
  }
  if (typeof source !== "string") {
    return source[name];
  }
  if (!source.includes("=")) {
    return source.trim();
  }
  return parseCookie(source)[name];
};

const defaultGetCookie = () => {
  return typeof document !== "undefined" ? document.cookie : undefined;
};

const resolveLanguage = (
  input: ValidationLanguageInput | undefined,
  {
    cookie,
    fallback,
    getCookie,
    isLanguage,
  }: {
    cookie: string;
    fallback: LangsUnion;
    getCookie: () => string | Record<string, string> | undefined;
    isLanguage: (value: unknown) => value is LangsUnion;
  },
): LangsUnion => {
  const selected = (() => {
    if (typeof input === "string") {
      const value = input.trim();
      return isLanguage(value) ? value : cookieValue(value, cookie);
    }

    if (input && typeof input === "object") {
      if (input.language !== undefined) {
        const value = input.language.trim();
        if (isLanguage(value)) {
          return value;
        }
      }
      if (input.cookies !== undefined) {
        return cookieValue(input.cookies, cookie);
      }
      if (input.cookie !== undefined) {
        return cookieValue(input.cookie, cookie);
      }
    }

    return cookieValue(getCookie(), cookie);
  })();

  return isLanguage(selected) ? selected : fallback;
};
