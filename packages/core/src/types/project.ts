import type { EngineSignature } from "./engines";
import type {
  BackendOptions,
  FrontendOptions,
  SidecarOptions,
} from "./integrations";
import type { TypeboxOptions } from "./typebox";

export type FolderConfig = {
  frontend?: FrontendOptions;
  backend?: BackendOptions;
  sidecar?: SidecarOptions;
  fetch?: boolean | { engine?: EngineSignature };
  validation?: boolean | TypeboxOptions;
  typecheck?: boolean;

  /**
   * By default no cache used, all types are resolved on every build.
   * Not an issue on small projects with under 100 routes;
   * but may start consume some time as many hundreds routes surfaces.
   * Set `cacheDir` to a git tracked path in your project to reuse resolved types.
   * Cache automatically updated as routes and/or referenced files changes.
   * Relative to config file.
   * */
  cacheDir?: string;
};

export type EnvSource = {
  scope: "frontend" | "backend" | "sidecar";
  file: string;
  env: Record<string, string>;
  /**
   * Frontend only: every key from the file, not just the `envPrefix` ones.
   * Read by the SSR server and the in-process test API; never bundled.
   * */
  serverEnv?: Record<string, string>;
};

export type SourceFolder = {
  // Source folder name, e.g. "front", "admin", "app"
  name: string;
  // Resolved folder configuration
  config: FolderConfig;
  // Resolved folder engines
  engines: Array<EngineSignature>;
  envSources: Array<EnvSource>;
};

/**
 * What `dist/run.js` needs to know about a built folder.
 * Written next to the folder's build output so the runner discovers folders from disk
 * rather than from a table that a partial build could leave stale.
 * */
export type SourceFolderManifest = {
  name: string;
  frontend?: {
    base: string;
    ssr: boolean;
  };
  backend?: {
    base: string;
    aliasPatterns: Array<string>;
  };
};

export type KosmoSettings = Partial<
  Record<"devHost" | "previewHost" | "distDir", string>
>;

export type ProjectSettings = {
  root: string;
  mode: string;
  sourceFolders: Array<SourceFolder>;
  /**
   * Runtime environment for a server child process.
   * The test harness sets it from the frontend's server-side env values.
   * */
  env?: Record<string, string>;
} & Required<KosmoSettings>;
