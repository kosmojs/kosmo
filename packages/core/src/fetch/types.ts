import type { stringifySearchParams } from "../generic";

export enum HTTPMethods {
  GET = "GET",
  POST = "POST",
  PUT = "PUT",
  PATCH = "PATCH",
  DELETE = "DELETE",
}

export type HTTPMethod = keyof typeof HTTPMethods;

export type ResponseMode =
  | "json"
  | "text"
  | "blob"
  | "formData"
  | "arrayBuffer"
  | "raw";

/**
 * Minimal transport contract: the call signature of fetch, without its runtime-specific statics.
 * The client only ever calls the transport, so the call signature is the whole contract;
 * the global fetch remains assignable to it.
 * */
export type Transport = {
  requestHandler: (
    input: string | URL | Request,
    init?: RequestInit,
  ) => Promise<Response>;
  responseHandler?: (a: {
    body: unknown;
    response: Response;
  }) => Promise<unknown>;
};

export type Options = {
  prefix?: string;
  /**
   * Route name, used only to annotate a thrown FetchError.
   * The generated client passes it; per-call options ignore it.
   * */
  route?: string;
  stringifySearchParams?: typeof stringifySearchParams;
  transport?: Transport | undefined;
  responseMode?: ResponseMode;
} & Pick<
  RequestInit,
  | "cache"
  | "credentials"
  | "integrity"
  | "keepalive"
  | "mode"
  | "redirect"
  | "referrer"
  | "referrerPolicy"
  | "signal"
  | "window"
>;

// Path can be a string, number, or array of these
export type PathEntry = string | number;

export type Data = Partial<
  Record<"query" | "json" | "form" | "raw", unknown> & {
    headers: Headers | Record<string, string>;
  }
>;

export type FetchMethod = {
  // No path, no data
  <T = unknown>(): Promise<T>;

  // Path without data
  <T = unknown>(path: PathEntry | Array<PathEntry>): Promise<T>;

  // Path with data
  <T = unknown>(path: PathEntry | Array<PathEntry>, data: Data): Promise<T>;

  // Path with data and options
  <T = unknown>(
    path: PathEntry | Array<PathEntry>,
    data: Data,
    opts: Options,
  ): Promise<T>;
};

export type FetchMapper = Record<HTTPMethod, FetchMethod>;

export interface HTTPError<T extends object = object> extends Error {
  body: T;
  response: Response;
}

export type HostOpt =
  | string
  | { hostname: string; port?: number; secure?: boolean };
