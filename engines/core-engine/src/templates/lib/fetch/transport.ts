import backend from "virtual:kosmo/backend-app";
import { createTransport } from "kosmojs/fetch/transport";

import { store } from "{{ createImport 'lib' 'ssr/store' }}";

export default backend ? createTransport(backend, store) : undefined;
