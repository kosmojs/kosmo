import type { Store } from "solid-js";

export type MaybeWrapped<T> = Store<T> | T;

export { snapshot as unwrap } from "solid-js";
