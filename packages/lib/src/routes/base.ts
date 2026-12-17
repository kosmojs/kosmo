import { dirname, join, resolve } from "node:path";
import { format, styleText } from "node:util";

import crc from "crc/crc32";
import {
  type ApiRoute,
  defaults,
  type PageRoute,
  type PageValidationDefinition,
  type PathToken,
  type PathTokenParamPart,
  type ProjectSettings,
  type ResolvedEntry,
  type RouteEntry,
  type SourceFolder,
  type ValidationDefinition,
} from "kosmojs";
import picomatch from "picomatch";
import { glob } from "tinyglobby";

import { pathResolver } from "../paths";
import { render } from "../render";
import * as templates from "../templates";
import {
  createH3Pattern,
  createHonoPattern,
  createPathPattern,
  pathTokensFactory,
} from "./paths";

export type ResolverSignature = {
  name: string;
  handler: (updatedFile?: string) => Promise<ResolvedEntry>;
};

export const API_ROUTE_BASENAME = "index";
export const API_ROUTE_PATTERN = `${API_ROUTE_BASENAME}.ts`;

export const API_USE_BASENAME = "use";
export const API_USE_PATTERN = `${API_USE_BASENAME}.ts`;

export const PAGE_ROUTE_BASENAME = "index";
export const PAGE_ROUTE_PATTERN = `${PAGE_ROUTE_BASENAME}.ts`;

const pageFileFormat = "%s.{tsx,vue,svelte,mdx}";

export const PAGE_FILE_BASENAME = "page";
export const PAGE_FILE_PATTERN = format(pageFileFormat, PAGE_FILE_BASENAME);

export const PAGE_LAYOUT_BASENAME = "layout";
export const PAGE_LAYOUT_PATTERN = format(pageFileFormat, PAGE_LAYOUT_BASENAME);

export const PAGE_ERROR_BASENAME = "error";
export const PAGE_ERROR_PATTERN = format(pageFileFormat, PAGE_ERROR_BASENAME);

const ROUTE_FILE_PATTERNS = [
  // match route files in api dir
  `${defaults.apiDir}/**/${API_ROUTE_PATTERN}`,
  // match use files in api dir
  `${defaults.apiDir}/**/${API_USE_PATTERN}`,
  // match route files in pages dir
  `${defaults.pagesDir}/**/${PAGE_ROUTE_PATTERN}`,
  // match page files in pages dir
  `${defaults.pagesDir}/**/${PAGE_FILE_PATTERN}`,
  // match layout files in pages dir
  `${defaults.pagesDir}/**/${PAGE_LAYOUT_PATTERN}`,
  // match per-route error files in pages dir
  `${defaults.pagesDir}/**/${PAGE_ERROR_PATTERN}`,
];

export const scanRoutes = async (
  projectSettings: ProjectSettings,
  sourceFolder: SourceFolder,
) => {
  const { createPath } = pathResolver(projectSettings, sourceFolder);

  const files = await glob(ROUTE_FILE_PATTERNS, {
    cwd: createPath.src(),
    absolute: true,
    onlyFiles: true,
    followSymbolicLinks: false,
    ignore: [
      // ignore top-level matches, routes resides in folders, even index route
      `${defaults.apiDir}/${API_ROUTE_PATTERN}`,
      `${defaults.apiDir}/${API_USE_PATTERN}`,
      `${defaults.pagesDir}/${PAGE_ROUTE_PATTERN}`,
      `${defaults.pagesDir}/${PAGE_FILE_PATTERN}`,
      `${defaults.pagesDir}/${PAGE_LAYOUT_PATTERN}`,
      `${defaults.pagesDir}/${PAGE_ERROR_PATTERN}`,
    ],
  });

  const routeFiles = new Set(files.filter(isPageRoute));

  // a page or error file is considered only if a sibling index file exists
  return files.filter((file) => {
    return isPageFile(file) || isPageError(file)
      ? routeFiles.has(createPageRoutePath({ fileFullpath: file }))
      : true;
  });
};

/**
 * The page files next to the index.ts of a page route,
 * picked up when the index.ts appears after them.
 * */
export const scanPageFiles = (routeFile: string) => {
  return glob(PAGE_FILE_PATTERN, {
    cwd: dirname(routeFile),
    absolute: true,
    onlyFiles: true,
    followSymbolicLinks: false,
  });
};

export const isRouteFile = (
  projectSettings: ProjectSettings,
  sourceFolder: SourceFolder,
  file: string,
):
  | [
      // Either `apiDir` or `pagesDir`
      folder: string,
      // Path to a file within the folder, nested at least one level deep
      file: string,
    ]
  | false => {
  const [
    // source folder name
    _sourceFolder,
    // route folder, api or pages
    _folder,
    ...rest
  ] = resolve(projectSettings.root, file)
    .replace(`${projectSettings.root}/${defaults.srcDir}/`, "")
    .split("/");

  /**
   * Ensure the file:
   * - is under the correct source root
   * - belongs to a known route folder (`api/` or `pages/`)
   * - is nested at least one level deep (not a direct child of the folder)
   * */
  if (!_folder || _sourceFolder !== sourceFolder.name || rest.length < 2) {
    return false;
  }

  return picomatch.isMatch(join(_folder, ...rest), ROUTE_FILE_PATTERNS)
    ? [_folder, rest.join("/")]
    : false;
};

export const isApiRoute = (file: string) => {
  return picomatch.matchBase(file, `**/${API_ROUTE_PATTERN}`);
};

export const isApiUse = (file: string) => {
  return picomatch.matchBase(file, `**/${API_USE_PATTERN}`);
};

export const isPageRoute = (file: string) => {
  return picomatch.matchBase(file, `**/${PAGE_ROUTE_PATTERN}`);
};

export const isPageFile = (file: string) => {
  return picomatch.matchBase(file, `**/${PAGE_FILE_PATTERN}`);
};

export const isPageLayout = (file: string) => {
  return picomatch.matchBase(file, `**/${PAGE_LAYOUT_PATTERN}`);
};

export const isPageError = (file: string) => {
  return picomatch.matchBase(file, `**/${PAGE_ERROR_PATTERN}`);
};

export const createRouteEntry = (
  projectSettings: ProjectSettings,
  sourceFolder: SourceFolder,
  fileFullpath: string,
): RouteEntry | undefined => {
  // scanner already is doing a great job on matching only relevant files
  // but doing a double check here to make sure only needed files added to stack
  const resolvedPaths = isRouteFile(
    projectSettings,
    sourceFolder,
    fileFullpath,
  );

  if (!resolvedPaths) {
    return;
  }

  const [folder, file] = resolvedPaths;

  const name = dirname(file);

  // id is unique across routes; route's files share same id
  const id = [
    //
    folder,
    name.replace(/\W+/g, "_"),
    crc(name),
  ].join("_");

  try {
    const pathTokens = pathTokensFactory(dirname(file));
    return {
      id,
      name,
      folder,
      file,
      fileFullpath,
      pathTokens,
      pathPattern: createPathPattern(pathTokens),
      honoPattern: createHonoPattern(pathTokens),
      h3Pattern: createH3Pattern(pathTokens),
    };
  } catch (
    // biome-ignore lint: any
    error: any
  ) {
    console.error(
      `${styleText("red", "ERROR")}: Failed parsing path for "${styleText("cyan", file)}"`,
    );
    console.error(error.message);
    return;
  }
};

/**
 * Weight of a single path segment.
 *
 * Fixed values per kind prevent complex mixed segments
 * from outscoring multiple statics.
 *
 *   static:   4  (exact match, most specific)
 *   mixed:    3+ (static + param parts; more statics = slightly higher)
 *   required: 2  (matches any single segment)
 *   optional: 1  (may or may not match)
 *   splat:    0  (matches anything, least specific)
 * */
const segmentWeight = (token: PathToken): number => {
  if (token.kind === "static") {
    return 4;
  }

  if (token.kind === "mixed") {
    let statics = 0;
    let optionals = 0;

    for (const part of token.parts) {
      if (part.type === "static") {
        statics += 1;
      } else if (part.kind === "optional" || part.kind === "splat") {
        optionals += 1;
      }
    }

    // unconditional statics contribute positively,
    // optionals penalize to avoid beating fully-static mixed routes
    return 3 + statics * 0.01 - optionals * 0.005;
  }

  const part = token.parts[0] as PathTokenParamPart;

  switch (part.kind) {
    case "required":
      return 2;
    case "optional":
      return 1;
    case "splat":
      return 0;
  }
};

/**
 * Compare two route entries for registration order.
 *
 * More specific routes sort first (higher priority).
 * Segments are compared left-to-right; first difference wins.
 *
 * When one route is a prefix of the other, the trailing segment
 * determines order: a trailing splat loses (shorter sibling first),
 * anything else wins (longer route is more specific).
 *
 * At equal weight and length, lexicographic tiebreak ensures
 * deterministic ordering across JS engines.
 * */
export const sortRoutes = (
  a: Pick<RouteEntry, "pathPattern" | "pathTokens">,
  b: Pick<RouteEntry, "pathPattern" | "pathTokens">,
): number => {
  const pairs = Array.from(
    { length: Math.max(a.pathTokens.length, b.pathTokens.length) },
    (_, i) => [a.pathTokens[i], b.pathTokens[i]] as const,
  );

  for (const [at, bt] of pairs) {
    if (!at || !bt) {
      // one route ran out of segments - check what the extra segment is
      const extra = at ?? bt;

      const isSplat =
        extra?.kind === "param"
          ? (extra.parts[0] as PathTokenParamPart).kind === "splat"
          : false;

      if (isSplat) {
        // trailing splat: shorter sibling registers first
        return at ? 1 : -1;
      }

      // trailing non-splat: longer route is more specific, registers first
      return at ? -1 : 1;
    }

    const aw = segmentWeight(at);
    const bw = segmentWeight(bt);

    if (aw !== bw) {
      return bw - aw;
    }
  }

  // same weight profile, same length: deterministic tiebreak
  return a.pathPattern.localeCompare(b.pathPattern);
};

/**
 * Compare two route entries for first-match resolution order,
 * as used by the generated svelte/mdx routers.
 *
 * Identical to `sortRoutes` except when one route is a prefix of the other
 * and the trailing extra segment is an optional parameter: there the SHORTER route goes first.
 * The longer route's pattern also matches the bare path (optional omitted),
 * but only the shorter route can serve it - deeper URLs never match the shorter one's pattern,
 * so it must get the first shot:
 *
 *   /blog               -> `blog`, not `blog/{category}/{tag}`
 *   /admin/x/resources  -> `admin/[tenant]/resources`, not `.../resources/{type}`
 *
 * Trailing splats already sort shorter-first in `sortRoutes`;
 * trailing static or required segments make the two patterns disjoint,
 * so their relative order is immaterial for first-match and stays as registration order.
 * */
export const sortRoutesForResolution = (
  a: Pick<RouteEntry, "pathPattern" | "pathTokens">,
  b: Pick<RouteEntry, "pathPattern" | "pathTokens">,
): number => {
  const shorter = a.pathTokens.length < b.pathTokens.length ? a : b;
  const longer = shorter === a ? b : a;

  /**
   * Equal-weight shared prefix approximates "no earlier difference decides":
   * when prefix weights differ, sortRoutes orders by that difference anyway,
   * and same-weight-different-static prefixes are disjoint patterns,
   * where relative order is immaterial for first-match.
   * */
  if (
    a.pathTokens.length !== b.pathTokens.length &&
    shorter.pathTokens.every((token, i) => {
      const counterpart = longer.pathTokens[i] as PathToken;
      return segmentWeight(token) === segmentWeight(counterpart);
    })
  ) {
    const extra = longer.pathTokens[shorter.pathTokens.length] as PathToken;

    if (
      extra.kind === "param" &&
      (extra.parts[0] as PathTokenParamPart).kind === "optional"
    ) {
      return shorter === a ? -1 : 1;
    }
  }

  return sortRoutes(a, b);
};

export const createPageRoutePath = (
  entry: Pick<RouteEntry, "fileFullpath">,
) => {
  return join(dirname(entry.fileFullpath), `${PAGE_ROUTE_BASENAME}.ts`);
};

export const createPageFilePath = (
  entry: Pick<RouteEntry, "fileFullpath">,
  ext: string,
) => {
  return join(dirname(entry.fileFullpath), `${PAGE_FILE_BASENAME}.${ext}`);
};

export const createPageErrorPath = (
  entry: Pick<RouteEntry, "fileFullpath">,
  ext: string,
) => {
  return join(dirname(entry.fileFullpath), `${PAGE_ERROR_BASENAME}.${ext}`);
};

export const extractTypesFromValidationDefinitions = (
  validationDefinitions: Array<ValidationDefinition | PageValidationDefinition>,
) => {
  return validationDefinitions.flatMap<{
    id: string;
    text: string;
  }>((def) => {
    return def.target === "response"
      ? def.variants.flatMap(({ id, body }) => {
          return body ? [{ id, text: body }] : [];
        })
      : [def.schema];
  });
};

export const renderRouteTypeDefinitions = <T extends ApiRoute | PageRoute>({
  params,
  typeDeclarations,
  validationDefinitions = [],
  ...rest
}: T extends PageRoute
  ? Pick<
      T,
      "params" | "typeDeclarations" | "validationDefinitions" | "loaderType"
    >
  : Pick<T, "params" | "typeDeclarations" | "validationDefinitions">) => {
  return render(templates.typesFile, {
    params,
    paramsSchema: params.schema.map((param, index) => {
      return {
        ...param,
        isRequired: param.kind === "required",
        isSplat: param.kind === "splat",
        refinement: params.refinements.at(index),
      };
    }),
    typeDeclarations,
    validationTypes: extractTypesFromValidationDefinitions(
      validationDefinitions,
    ),
    ...rest,
  });
};
