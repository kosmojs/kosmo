import type { PageErrorProps } from "../types";

export * from "./validation";

export const createErrorPageFactory = <T>() => {
  return (factory: (props: PageErrorProps) => T) => {
    return function PageError(props: PageErrorProps) {
      return factory(props);
    };
  };
};
