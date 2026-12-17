import type { LazyLoader, MaybeLoader } from "../types";

export const resolveModule = <T>(loader: MaybeLoader<T>): T | Promise<T> => {
  if (typeof loader === "function") {
    return (loader as LazyLoader<T>)().then((resolved) => resolved.default);
  }
  return loader;
};
