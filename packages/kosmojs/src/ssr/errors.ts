import { AsyncLocalStorage } from "node:async_hooks";

/**
 * The route errors of one server render, recorded while it renders.
 * The first error of each kind is kept.
 * */
export type RouteErrors = {
  /** the route failed: its page contract, assets or loader rejected */
  failed?: { error: unknown };
  /** an error file rendered this error */
  handled?: { error: unknown };
  /** render errors the framework recovered from - reported, the response is unaffected */
  recovered: Array<unknown>;
};

/**
 * Route errors in their own render-scoped context, apart from the request store.
 *
 * Each source folder's SSR bundle creates its own, in its generated `lib/ssr/errors.ts`;
 * the client graph gets no-op reporters instead, via `virtual:kosmo/ssr-errors`.
 * */
export const createRouteErrors = () => {
  const store = new AsyncLocalStorage<RouteErrors>();

  return {
    /** run a render recording its route errors into `errors` */
    run<T>(errors: RouteErrors, render: () => T): T {
      return store.run(errors, render);
    },

    reportRouteError(error: unknown) {
      // a thrown Response is a redirect, not a failure
      if (error instanceof Response) {
        return;
      }
      const errors = store.getStore();
      if (errors && errors.failed === undefined) {
        errors.failed = { error };
      }
    },

    reportHandledError(error: unknown) {
      const errors = store.getStore();
      if (errors && errors.handled === undefined) {
        errors.handled = { error };
      }
    },

    reportRecoveredError(error: unknown) {
      store.getStore()?.recovered.push(error);
    },
  };
};
