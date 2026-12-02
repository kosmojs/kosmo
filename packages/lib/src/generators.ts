import type {
  ApiRoute,
  GeneratorFactory,
  GeneratorSignature,
  PageRoute,
  ProjectSettings,
  ResolvedEntry,
  SourceFolder,
  WatcherEvent,
} from "@kosmojs/core";

export const defineGenerator = <O extends object, R extends boolean = false>({
  meta,
  factory,
  dependencies,
  devDependencies,
}: Omit<GeneratorSignature<O>, "factory"> & {
  factory: (s: ProjectSettings, f: SourceFolder, o?: O) => GeneratorFactory;
}): [R] extends [true]
  ? (o: O) => GeneratorSignature<O>
  : (o?: O) => GeneratorSignature<O> => {
  return ((options?: O) => {
    return {
      meta,
      factory: (settings: ProjectSettings, folder: SourceFolder) => {
        return factory(settings, folder, options);
      },
      dependencies,
      devDependencies,
      options,
    };
  }) as never;
};

export const defineGeneratorFactory = <O extends object>(
  factory: (s: ProjectSettings, f: SourceFolder, o?: O) => GeneratorFactory,
) => factory;

/**
 * Filter watched API routes by event.
 * Handle 3 cases:
 * - event is undefined (means initial call): process all routes.
 * - `create` event given: process newly added route.
 *   Files can arrive already containing content (git checkout, cp) -
 *   clients must generate on create, not only on a subsequent update.
 * - `update` event given: process the updated route,
 *    and any route referencing the updated file (shared types).
 * */
export const createWatchedApiRouteEntriesFilter = (
  event: WatcherEvent | undefined,
  eventsOfInterest: Array<WatcherEvent["kind"]>,
) => {
  return ({ kind, entry }: ResolvedEntry) => {
    if (!event) {
      // no event (initial call), process all routes
      return true;
    }
    if (!eventsOfInterest.includes(event.kind)) {
      return false;
    }
    if (kind === "apiRoute" || kind === "apiUse") {
      return entry.fileFullpath !== event.file
        ? (entry as ApiRoute).referencedFiles?.includes(event.file)
        : true;
    }
    return false;
  };
};
/**
 * Filter watched page routes by event.
 * Handle 3 cases:
 * - event is undefined (means initial call): process all routes.
 * - `create` event given: process newly added route.
 *   Files can arrive already containing content (git checkout, cp) -
 *   clients must generate on create, not only on a subsequent update.
 * - `update` event given: process the updated route,
 *    and any route referencing the updated file (shared types).
 *
 * A route is matched by its index.ts and by its page file alike,
 * so creating either one seeds whichever of the two is still empty.
 * */
export const createWatchedPageRouteEntriesFilter = (
  event: WatcherEvent | undefined,
  eventsOfInterest: Array<WatcherEvent["kind"]>,
) => {
  return ({ kind, entry }: ResolvedEntry) => {
    if (!event) {
      // no event (initial call), process all routes
      return true;
    }
    if (!eventsOfInterest.includes(event.kind)) {
      return false;
    }
    if (kind === "pageRoute") {
      return entry.fileFullpath !== event.file
        ? (entry as PageRoute).referencedFiles?.includes(event.file)
        : true;
    }
    return kind === "pageFile" || kind === "pageLayout" || kind === "pageError"
      ? entry.fileFullpath === event.file
      : false;
  };
};
