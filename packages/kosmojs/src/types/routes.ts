import type { FetchError, HTTPError, ValidationError } from "../errors";
import type { HostOpt } from "../fetch";
import type { ResolvedTypeSignature } from "./generic";
import type {
  PageValidationDefinition,
  PageValidationSchemas,
  ValidationDefinition,
} from "./validation";

export type PathTokenStaticPart = {
  type: "static";
  value: string;
};

export type PathTokenParamPart = {
  type: "param";
  kind: "required" | "optional" | "splat";
  name: string;
  /** codegen-safe identifier: sanitized name + crc suffix when needed */
  const: string;
};

export type PathToken = {
  kind:
    | "static" // segment is purely static
    | "param" // segment is a single pure param (no static parts)
    | "mixed"; // segment has both static and param parts

  // original segment string, eg. [id] or {name} or {...path}
  orig: string;

  // path-to-regexp pattern obtained from original segment,
  // eg. :id or {/:name} or {/*path}
  pattern: string;

  // parsed parts of the segment
  parts: Array<PathTokenStaticPart | PathTokenParamPart>;
};

/**
 * route entry as found in file-system, before any processing
 * */
export type RouteEntry = {
  // Unique ID across all routes, safe to use as a JavaScript identifier
  // in generated code (constants, imports, etc.).
  // ID is unique across routes; route's files share same id.
  id: string;
  name: string;
  // root folder route defined in; either api or pages
  folder: string;
  // path to route file, relative to route folder
  file: string;
  fileFullpath: string;
  pathTokens: Array<PathToken>;
  // path-to-regexp pattern
  pathPattern: string;
  // hono path pattern
  honoPattern: string;
  // h3 path pattern
  h3Pattern: string;
};

export type NestedRouteEntry = {
  page: Omit<RouteEntry, "fileFullpath"> | undefined;
  layout: Omit<RouteEntry, "fileFullpath"> | undefined;
  parent: string | undefined;
  children: Array<NestedRouteEntry>;
};

export type ApiRoute = RouteEntry & {
  params: {
    id: string;
    schema: Array<PathTokenParamPart>;
    // positional refinements, in path order
    refinements: Array<{ index: number; text: string }>;
    resolvedType: ResolvedTypeSignature | undefined;
  };
  optionalParams: boolean;
  methods: Array<string>;
  typeDeclarations: Array<TypeDeclaration>;
  validationDefinitions: Array<ValidationDefinition>;
  // absolute path to referenced files
  referencedFiles: Array<string>;
};

export type ApiUse = RouteEntry;

export type PageRouteLoaderType =
  | {
      kind: "route";
      // the API route name
      text: string;
    }
  | {
      kind: "function";
      id: string;
      // the loader's return type, or `unknown`
      text: string;
    };

export type PageRoute = Omit<RouteEntry, "honoPattern" | "h3Pattern"> & {
  params: {
    id: string;
    schema: Array<PathTokenParamPart>;
    // positional refinements, in path order
    refinements: Array<{ index: number; text: string }>;
    resolvedType: ResolvedTypeSignature | undefined;
  };
  typeDeclarations?: Array<TypeDeclaration>;
  validationDefinitions?: Array<PageValidationDefinition>;
  loaderType: PageRouteLoaderType | undefined;
  // absolute path to referenced files
  referencedFiles?: Array<string>;
};

export type PageFile = RouteEntry;

export type PageLayout = RouteEntry;

export type PageError = RouteEntry;

export type PageRouteLoaderDefinition<
  Params = Record<string, unknown>,
  Query = Record<string, unknown>,
  LoaderData = unknown,
  StaticParams = unknown,
> = {
  staticParams?: Array<StaticParams>;
  loader?: (context: {
    params: Params;
    query: Query;
    signal?: AbortSignal | undefined;
  }) => LoaderData | Promise<LoaderData>;
};

export type PageRedirectContext<
  Params extends Record<string, unknown> = Record<string, unknown>,
  Query extends Record<string, unknown> = Record<string, unknown>,
> = { params: Params; query: Query };

export type PageRedirectFunction<
  Params extends Record<string, unknown> = Record<string, unknown>,
  Query extends Record<string, unknown> = Record<string, unknown>,
> = (context: PageRedirectContext<Params, Query>) => unknown | Promise<unknown>;

export type PageRedirectDeclaration<
  Params extends Record<string, unknown> = Record<string, unknown>,
  Query extends Record<string, unknown> = Record<string, unknown>,
> = string | PageRedirectFunction<Params, Query>;

export type PageRedirectResponse = {
  location: string;
  status: number;
};

export type LazyLoader<T> = () => Promise<{ default: T }>;

export type MaybeLoader<T> = T | LazyLoader<T>;

export type PageAssets = {
  validationSchemas: PageValidationSchemas;
  loader?: PageRouteLoaderDefinition["loader"];
  redirect?: PageRedirectDeclaration | undefined;
};

/**
 * Props every `error.<ext>` component receives, per-route and root alike.
 * `error` is a ValidationError, FetchError or HTTPError.
 * */
export type PageErrorProps = {
  kind: "http" | "fetch" | "validation";
  error: (HTTPError | FetchError | ValidationError) & { status?: number };
  reset?: () => void;
  params?: Record<string, unknown>;
  query?: Record<string, unknown>;
};

export type ResolvedEntry =
  | { kind: "apiRoute"; entry: ApiRoute }
  | { kind: "apiUse"; entry: ApiUse }
  | { kind: "pageRoute"; entry: PageRoute }
  | { kind: "pageFile"; entry: PageFile }
  | { kind: "pageLayout"; entry: PageLayout }
  | { kind: "pageError"; entry: PageError };

export type TypeDeclaration = {
  text: string;

  importDeclaration?: {
    name: string;
    alias?: string | undefined;
    path: string;
  };

  exportDeclaration?: {
    name: string;
    alias?: string | undefined;
    path?: string | undefined;
  };

  typeAliasDeclaration?: {
    name: string;
  };

  interfaceDeclaration?: {
    name: string;
  };

  enumDeclaration?: { name: string };
};

export type PathParams = {
  text: string;
  properties: Array<{ name: string; type: string }>;
};

export type ApiRouteResolverCache = {
  hash: number;
  referencedFiles: Record<string, number>;
} & Pick<
  ApiRoute,
  "params" | "methods" | "typeDeclarations" | "validationDefinitions"
>;

export type PageRouteResolverCache = {
  hash: number;
  referencedFiles: Record<string, number>;
} & Pick<
  PageRoute,
  "params" | "typeDeclarations" | "validationDefinitions" | "loaderType"
>;

export type RouteResolverCacheFactory = <
  T extends "api" | "pages",
  R = T extends "api" ? ApiRouteResolverCache : PageRouteResolverCache,
>(o: {
  // abs path
  projectRoot: string;
  // abs path
  cacheDir: string;
  route: Pick<ApiRoute, "id" | "file" | "fileFullpath">;
  extraContext?: object;
}) => {
  get: (opt?: { validate?: boolean }) => Promise<R | undefined>;
  // set is taking referencedFiles as an array
  // and transforming into an object;
  // also is adding a hash.
  set: (
    cache: Omit<R, "hash" | "referencedFiles"> & {
      referencedFiles: Array<string>;
    },
  ) => Promise<R>;
};

type RouteSerialized = Pick<RouteEntry, "name" | "pathPattern"> & {
  params: Array<Pick<PathTokenParamPart, "kind" | "name">>;
};

export type ApiRouteSerialized = RouteSerialized & {
  numericProperties: {
    params: Array<string>;
    query: Record<
      // GET, POST etc.
      string,
      Array<string>
    >;
  };
  booleanProperties: {
    query: Record<
      // GET, POST etc.
      string,
      Array<string>
    >;
  };
};

export type PageRouteSerialized = RouteSerialized & {
  numericProperties: { params: Array<string>; query: Array<string> };
  booleanProperties: { query: Array<string> };
};

/**
 * Arguments of `path`, and of `href` after the host.
 * Params may be omitted when an empty tuple fits ParamsT,
 * that is when every param is optional: a route without params,
 * or one whose params are all optional or splats with nothing required after them.
 *
 * One signature rather than overloads: a route map indexed by a union of keys
 * yields a union of these functions, and TypeScript cannot call a union
 * whose members carry overloads that differ.
 * */
type RoutePathOptions = { prefix?: boolean | string };

type RoutePathArgs<ParamsT extends readonly unknown[]> = [] extends ParamsT
  ? [params?: ParamsT, query?: Record<string, unknown>, opt?: RoutePathOptions]
  : [params: ParamsT, query?: Record<string, unknown>, opt?: RoutePathOptions];

type RouteCreatePathArgs = [
  params: Record<string, unknown>,
  query?: Record<string, unknown>,
  opt?: RoutePathOptions,
];

export type RoutePathMethods<ParamsT extends readonly unknown[]> = {
  paramsMapper: (
    params: ParamsT,
    opt?: { coerceNumbers?: boolean },
  ) => Record<string, unknown>;

  createParamsEntries: (
    params: Record<string, unknown>,
  ) => [keys: Array<string>, values: Array<unknown>];

  // untyped params, internal use only
  pathFromParamsMap: (paramsMap: RouteCreatePathArgs[0]) => string;
  pathFromParamsTuple: (params: ParamsT) => string;

  // untyped params, internal use only
  createPath: (...args: RouteCreatePathArgs) => string;
  path: (...args: RoutePathArgs<ParamsT>) => string;

  // untyped params, internal use only
  createHref: (host: HostOpt, ...args: RouteCreatePathArgs) => string;
  href: (host: HostOpt, ...args: RoutePathArgs<ParamsT>) => string;
};
