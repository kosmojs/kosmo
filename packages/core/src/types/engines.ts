import type { UserConfig } from "vite";

import type { ChassisCommand } from "./generic";
import type { FolderConfig, ProjectSettings, SourceFolder } from "./project";
import type { ResolvedEntry } from "./routes";

export type WatcherEvent = {
  kind: "create" | "update" | "delete";
  file: string;
};

export type EngineMeta = {
  name: string;

  /*
   * Used on core built-in engines to distinguish them from user-defined ones.
   * api/fetch engines always run first, ssr always run last.
   * User engines run in the order they were added.
   * */
  slot?: "backend" | "frontend" | "fetch" | "ssr" | "ssg" | "test";

  /**
   * Enables type resolution for engines that require fully resolved type information.
   *
   * When `true`, types are resolved to their flattened representations before
   * engine execution, making complete type data available.
   * */
  resolveTypes?: boolean;

  /**
   * jsx option per folder.
   * react and solid plugins compiles JSX, preserve works.
   * mdx does not compile JSX, react-jsx needed.
   * */
  jsx?: "preserve" | "react-jsx";

  /**
   * JSX transform target for this engine's source folder.
   * Sets the `jsxImportSource` in the source folder's tsconfig,
   * ensuring correct JSX type resolution per framework.
   * e.g. "react", "solid-js", "preact"
   * */
  jsxImportSource?: string;

  /**
   * Additional TypeScript type packages to include in the source folder's
   * tsconfig `types` array. Merged with the base types (vite/client, @types/node)
   * to ensure framework-specific ambient types are available.
   * e.g. ["@types/koa", "@types/formidable"]
   * */
  types?: Array<string>;
};

export type EngineFactory = {
  // Vite config provided by engine itself
  viteConfig?: (o: {
    kind: "frontend" | "backend" | "sidecar";
    command: ChassisCommand;
  }) => UserConfig;

  seed: () => Promise<void>;

  watch?: (
    entries: Array<ResolvedEntry>,
    event?: WatcherEvent,
  ) => Promise<void>;

  // runs before Vite build
  build?: (entries: Array<ResolvedEntry>) => Promise<void>;

  // runs after Vite build
  postBuild?: (entries: Array<ResolvedEntry>) => Promise<void>;

  /**
   * Modules whose content should not touch the fs.
   * Content potentially differs between the CSR and SSR graphs.
   *
   * Declared once and resolved per build by the `kosmo:virtualModules` Vite plugin,
   * so the choice is made at resolution time and nothing written on disk.
   * That is what lets a dev server and a production build share a project directory:
   * neither can flip a file under the other.
   * */
  virtualModules?: (command: ChassisCommand) => Array<VirtualModule>;
};

export type VirtualModule = {
  // Bare specifier the plugin owns, e.g. "virtual:kosmo/fetch-transport"
  specifier: string;
  // Source served on every graph except the SSR bundle
  csr: string;
  // Source served on the SSR bundle
  ssr: string;
};

/**
 * Providing a function allow a engine to vary its dependencies by options.
 * */
type EngineDependencies =
  | Record<string, string>
  | ((c: FolderConfig) => Record<string, string>);

export type EngineSignature<Options extends object = object> = {
  meta: EngineMeta;
  factory: (
    projectSettings: ProjectSettings,
    sourceFolder: SourceFolder,
  ) => EngineFactory;
  options?: Options;
  dependencies?: EngineDependencies;
  devDependencies?: EngineDependencies;
};
