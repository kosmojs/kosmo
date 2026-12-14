import { isJSONContentType, maybeNumber } from "../generic";
import type { ApiRouteSerialized, ValidationTarget } from "../types";
import type { HostOpt, ResponseMode } from "./types";

export const createHost = (host: HostOpt): string => {
  if (typeof host === "string") {
    return host;
  }

  if (typeof host === "object") {
    return [
      host.secure ? "https://" : "http://",
      host.hostname,
      host.port ? `:${host.port}` : "",
    ]
      .join("")
      .replace(/\/+$/, "");
  }

  throw new Error(
    "Expected host to be a string or an object like { hostname: string; port?: number; secure?: boolean }",
  );
};

export const payloadResolver = <T>(
  payload: Partial<Record<ValidationTarget, T>> | undefined,
  target: ValidationTarget,
  method: string,
  { numericProperties }: Pick<ApiRouteSerialized, "numericProperties">,
): T | Record<string, unknown> | undefined => {
  const data = payload?.[target];

  if (target === "query") {
    return Object.fromEntries(
      Object.entries({ ...data }).map(([k, v]) => {
        return [
          k,
          numericProperties.query[method]?.includes(k)
            ? Array.isArray(v)
              ? v.map((v) => maybeNumber(v))
              : maybeNumber(v)
            : v,
        ];
      }),
    );
  }

  if (data instanceof FormData) {
    return [...data].reduce<
      Record<string, FormDataEntryValue | Array<FormDataEntryValue>>
    >((map, [key, val]) => {
      if (key in map) {
        map[key] = [map[key]].flat().concat(val);
      } else {
        map[key] = val;
      }
      return map;
    }, {});
  }

  return data;
};

export const guessResponseMode = (
  response: Response,
): Exclude<ResponseMode, "raw"> => {
  const contentType = response.headers.get("content-type") ?? "";

  const type = contentType.split(";")[0].trim().toLowerCase();

  if (isJSONContentType(type)) {
    return "json";
  }

  if (
    type === "multipart/form-data" ||
    type === "application/x-www-form-urlencoded"
  ) {
    return "formData";
  }

  if (
    type.startsWith("text/") ||
    type === "application/xml" ||
    (type.endsWith("+xml") && type !== "image/svg+xml") ||
    type === "application/x-ndjson" ||
    type === "application/json-seq"
  ) {
    return "text";
  }

  return "blob";
};
