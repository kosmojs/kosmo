declare module "#templates/*" {
  const src: string;
  export default src;
}

declare module "virtual:kosmo/ssr-errors" {
  /**
   * Record a route's errors into the request store of a server render.
   * No-ops on the client. Supplied by the `kosmo:virtualModules` Vite plugin - there is no file.
   * */
  /** the route failed: its page contract, assets or loader rejected */
  export const reportRouteError: (error: unknown) => void;
  /** an error file rendered this error */
  export const reportHandledError: (error: unknown) => void;
  /** the framework recovered from this render error */
  export const reportRecoveredError: (error: unknown) => void;
}
