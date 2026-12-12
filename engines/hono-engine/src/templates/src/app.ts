import appFactory from "{{ createImport 'libApi' 'factory' }}";
import defaultErrorHandler from "./errors";

export default appFactory(({ app }) => {
  app.onError(defaultErrorHandler);
})
