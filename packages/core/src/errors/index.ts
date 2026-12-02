import type {
  ValidationErrorData,
  ValidationErrorEntry,
  ValidationTarget,
} from "../types/validation";

/**
 * Standardized error wrapper used by validation generators.
 *
 * Instances of this class are thrown whenever validation fails,
 * carrying both the validation target and the list of validation error details.
 * Used uniformly on both backend and frontend validation.
 * */
export class ValidationError extends Error {
  public target: ValidationTarget;
  public errors: Array<ValidationErrorEntry> = [];
  public override message: string;
  public errorMessage: string;
  public errorSummary: string;
  public route: string;
  public data: unknown;

  constructor([target, { errors, errorMessage, errorSummary, route, data }]: [
    ValidationTarget,
    ValidationErrorData,
  ]) {
    super(JSON.stringify(errors, null, 2));
    this.name = `${target}ValidationError`;
    this.target = target;
    this.errors = errors;
    this.message = errorMessage;
    this.errorMessage = errorMessage;
    this.errorSummary = errorSummary;
    this.route = route;
    this.data = data;
  }
}

export class HTTPError extends Error {
  public status: number;
  public override message: string;

  constructor([status, message]: [status: number, message: string]) {
    super(`${status}: ${message}`);
    this.status = status;
    this.message = message;
  }
}

export type FetchErrorOptions = {
  message?: string;
  route?: string;
  method?: string;
  url?: string;
  status: number;
  statusText?: string;
  response?: Response;
  body?: unknown;
  cause?: unknown;
};

/**
 * A fetch client call that did not produce a usable response:
 * an HTTP error status, a response that failed to parse, or a transport failure.
 * `status` is `0` when no response was received.
 * */
export class FetchError extends Error {
  public route: string | undefined;
  public method: string | undefined;
  public url: string | undefined;
  public status: number;
  public statusText: string;
  public response: Response | undefined;
  public body: unknown;

  constructor({
    message,
    route,
    method,
    url,
    status,
    statusText,
    response,
    body,
    cause,
  }: FetchErrorOptions) {
    super(
      message ?? statusText ?? `Request failed with status ${status}`,
      cause === undefined ? undefined : { cause },
    );
    this.name = "FetchError";
    this.route = route;
    this.method = method;
    this.url = url;
    this.status = status;
    this.statusText = statusText ?? "";
    this.response = response;
    this.body = body;
  }
}

/**
 * Errors the framework can render a page for, as opposed to a rendering bug.
 * */
export const isOperationalError = (error: unknown) => {
  return error instanceof ValidationError
    ? "validation"
    : error instanceof FetchError
      ? "fetch"
      : error instanceof HTTPError
        ? "http"
        : undefined;
};
