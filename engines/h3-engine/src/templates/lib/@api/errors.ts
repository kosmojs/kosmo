import { type H3Event, HTTPError as H3HTTPError } from "h3";

import { HTTPError, ValidationError } from "@kosmojs/core";

type ErrorHandler = (
  error: any,
  event: H3Event,
) => Promise<Response> | Response;

export type ErrorHandlerFactory = (handler: ErrorHandler) => ErrorHandler;

export const errorHandlerFactory: ErrorHandlerFactory = (handler) => {
  // H3 wraps thrown values in its own HTTPError with the original error as `cause`.
  // Unwrap the errors KosmoJS classifies so the seeded handler can use the framework-neutral HTTPError.
  // Native H3 errors and anything else pass through.
  return (error, event) => {
    if (error instanceof H3HTTPError) {
      const { cause } = error;
      if (cause instanceof ValidationError || cause instanceof HTTPError) {
        return handler(cause, event);
      }
    }
    return handler(error, event);
  };
};
