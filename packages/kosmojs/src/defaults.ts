export const defaults = {
  appPrefix: "#",
  srcPrefix: "@",
  libPrefix: "_",

  appSrcPrefix: "#src",
  appLibPrefix: "#lib",

  coreDir: "core",
  srcDir: "src",
  libDir: "lib",
  varDir: "var",

  configDir: "config",
  apiDir: "api",
  pagesDir: "pages",
  entryDir: "entry",
  fetchDir: "fetch",
  sidecarDir: "sidecar",

  distDir: "dist",
  viteCacheDir: "vite",

  refineTypeName: "VRefine",
};

export enum FRONTENDS {
  react = "React",
  vue = "Vue",
  solid = "Solid",
  svelte = "Svelte",
  mdx = "MDX",
}

export enum BACKENDS {
  hono = "Hono",
  h3 = "H3",
  koa = "Koa",
}

export const DEFAULT_HOST = "127.0.0.1";
export const DEFAULT_PORT = 4556;

export const DEFAULT_PREVIEW_HOST = DEFAULT_HOST;
export const DEFAULT_PREVIEW_PORT = 4558;

export const DEFAULT_TEST_FILE = "%s.test.ts";
export const DEFAULT_TEST_PATTERN = "%s.{test,spec}.ts";

export const DEFAULT_ENV_PREFIX = "VITE_";

export const MIME_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript",
  ".mjs": "application/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".map": "application/json",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml",
  ".webmanifest": "application/manifest+json",
  ".png": "image/png",
  ".apng": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".otf": "font/otf",
};
