import type {
  CSRFactory,
  PageErrorProps,
  RouterFactoryReturn,
  SSRFactory,
} from "../types";

export * from "./navigation";
export * from "./redirect";
export * from "./resolve";
export * from "./validation";

export const createErrorPageFactory = <T>() => {
  return (factory: (props: PageErrorProps) => T) => {
    return function PageError(props: PageErrorProps) {
      return factory(props);
    };
  };
};

export const createRouterFactory = <
  RouteT,
  ComponentT,
  OptionsT extends {
    client?: Record<string, unknown>;
    server?: Record<string, unknown>;
  } = {},
  ClientReturnT = RouterFactoryReturn<
    ComponentT,
    OptionsT extends { client: object } ? OptionsT["client"] : {}
  >,
  ServerReturnT = RouterFactoryReturn<
    ComponentT,
    OptionsT extends { server: object } ? OptionsT["server"] : {}
  >,
>() => {
  return (
    factory: (routes: Array<RouteT>) => {
      clientRouter: () => ClientReturnT;
      serverRouter: (url: URL) => ServerReturnT;
    },
  ) => factory;
};

export const serverRenderFactory: <
  StreamImplementationRequired extends boolean = true,
>() => SSRFactory<StreamImplementationRequired> = () => {
  return (factory) => factory();
};

export const clientRenderFactory: () => CSRFactory = () => {
  return async (factory) => {
    const methods = factory();
    if (window.__KOSMO_HYDRATION_BOOL__) {
      if (typeof methods.hydrate === "function") {
        await methods.hydrate();
      } else {
        console.error("❌ `hydrate` method is required in entry/client");
      }
    } else {
      if (typeof methods.mount === "function") {
        await methods.mount();
      } else {
        console.error("❌ `mount` method is required in entry/client");
      }
    }
  };
};
