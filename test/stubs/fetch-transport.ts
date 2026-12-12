import type { Transport } from "@kosmojs/core/fetch";

/**
 * Unit tests import generated route assets directly to read their schemas.
 * Assets also carry the fetch client, which imports the Vite-only transport
 * virtual module; outside a built app it resolves to the browser default.
 * */
const transport: Transport | undefined = undefined;

export default transport;
