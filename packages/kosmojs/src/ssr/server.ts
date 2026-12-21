import { access, constants, readFile } from "node:fs/promises";
import type { IncomingMessage, ServerResponse } from "node:http";
import { extname, join, resolve } from "node:path";

import { getRequestListener } from "@hono/node-server";
import { type Context, Hono } from "hono";
import { StreamingApi } from "hono/utils/stream";
import { glob } from "tinyglobby";

import { MIME_TYPES } from "../defaults";
import { compileAliasPatterns, matchBase } from "../dispatch";
import type { FetchApp, NodeApp, SSRSetup } from "../types";
import { redirectCodes, ssrOrigin } from "./base";
import type { RouteErrors } from "./errors";

type NodeListener = (req: IncomingMessage, res: ServerResponse) => void;

type AssetInfo = {
  file: string;
  // Raw file contents kept in memory for fast, zero-I/O responses.
  buffer: Uint8Array;
  // HTTP Content-Type header for this asset (derived from extension).
  contentType: string;
  // Cached size to set Content-Length without re-measuring the buffer.
  size: number;
  // Cache-Control header - hashed assets are immutable, public/ files are not.
  cacheControl: string;
};

const HEAD_CLOSE_PATTERN = /<\/head\s*>/i;

const INTERNAL_ERROR_HTML = "<h1>500: Internal Server Error</h1>";

/**
 * What a render reads from the request store.
 * */
type RenderContext = {
  headers: Record<string, string>;
  url: string;
};

type RenderOutcome = { status: number } | { error: unknown } | undefined;

/**
 * Called with every error that fails a request,
 * and with a failure past a streamed shell, which can only be reported.
 * */
export type SSRErrorHandler = (error: Error & { url: string }) => void;

export const ssrServerFactory = ({
  root,
  base,
  backendBase,
  backendAliasPatterns,
  routeMap,
}: {
  root: string;
  base: string;
  backendBase: string;
  backendAliasPatterns: Array<string>;
  routeMap: Array<{ pathPattern: string; renderMode: string }>;
}) => {
  /**
   * `errorHandler` is internal, alongside the app's own `onError` hook:
   * SSG collects the routes that failed through it.
   * */
  const createApp = async (
    errorHandler?: SSRErrorHandler,
  ): Promise<FetchApp> => {
    // Import the SSR entry produced by Vite's ssr build.
    const {
      ssrApp,
      withSsrContext,
      withRouteErrors,
      resolveRenderOutcome,
    }: {
      ssrApp: SSRSetup;
      withSsrContext: <T>(context: RenderContext, render: () => T) => T;
      withRouteErrors: <T>(errors: RouteErrors, render: () => T) => T;
      resolveRenderOutcome: (errors: RouteErrors) => RenderOutcome;
    } = await import(`${root}/app.js`);

    // Read the client index.html that includes <!--app-html--> placeholder
    const template = await readFile(`${root}/index.html`, "utf8");

    // Load the Vite manifest
    const manifest = await import(`${root}/.vite/manifest.json`, {
      with: { type: "json" },
    }).then((e) => e.default);

    const { renderToString, renderToStream, onError } = ssrApp;

    const [htmlStart, htmlEnd = ""] = template.split(/<!--\s*app-html\s*-->/);

    const assets = await loadAssets(root);

    const ssrOptions = () => {
      const cssAssets = [...assets.entries()].flatMap(
        ([path, { file, buffer, size }]) => {
          // Vite is naming assets by entry name
          if (!/^__kosmo_ssr_bundle-.+\.css$/i.test(file)) {
            return [];
          }

          // skip if template contains a file with same hash
          if (template.includes(file.replace(/^__kosmo_ssr_bundle\b/, ""))) {
            return [];
          }

          return [
            {
              kind: "css" as const,
              tag: `<link rel="stylesheet" crossorigin href="${path}" />`,
              content: new TextDecoder().decode(buffer),
              size,
              path,
            },
          ];
        },
      );

      const content = "window.__KOSMO_HYDRATION_BOOL__ = true;";

      return {
        template,
        manifest,
        assets: [
          ...cssAssets,
          {
            kind: "js" as const,
            tag: `<script>${content}</script>`,
            content,
            size: content.length,
          },
        ],
      };
    };

    /**
     * A redirect reaches the server as a thrown Response:
     * React Router throws one for `redirect()`, the solid and vue integrations throw one
     * for a redirect their router made, and a loader may throw one itself.
     * Turned into the redirect here, as long as it carries one;
     * any other Response thrown is a bug in the app, not a page to render.
     * */
    const respondWithRedirect = (ctx: Context, response: Response) => {
      const location = response.headers.get("Location");
      if (!location || !redirectCodes.includes(response.status)) {
        ctx.status(500);
        return ctx.html("<h1>500: Malformed redirect</h1>");
      }
      return ctx.redirect(location, response.status as never);
    };

    const injectHead = (html: string, head: string) => {
      const error = "WARN: missing </head> - required for SSR head injection";
      if (HEAD_CLOSE_PATTERN.test(html)) {
        return html.replace(HEAD_CLOSE_PATTERN, (headEnd) => {
          return [head, headEnd].join("\n");
        });
      }
      console.error(error);
      return `${html}\n<script>console.error("${error}")</script>`;
    };

    /**
     * Reported to the app's `onError` hook when it has one, otherwise to the console.
     * The hook reports only: it never changes the response, and a hook that throws is logged.
     * */
    const reportError = (
      url: string,
      error: unknown,
      { recovered = false }: { recovered?: boolean } = {},
    ) => {
      const reported = (
        error instanceof Error
          ? error
          : new Error(String(error), { cause: error })
      ) as Error & { url: string };

      // assign, not spread: message and stack are non-enumerable on Error,
      // a spread silently drops them
      Object.assign(reported, { url });

      if (onError) {
        try {
          onError(reported);
        } catch (hookError) {
          console.error("ERROR: SSR onError hook threw");
          console.error(hookError);
        }
      } else {
        console.error(
          recovered
            ? `ERROR: SSR render error at ${url}, recovered by the framework`
            : `ERROR: SSR failed rendering ${url}`,
        );
        console.error(reported);
        console.error();
      }

      errorHandler?.(reported);
    };

    /**
     * Render errors the framework recovered from are reported once each,
     * skipping the ones the request already reported or an error file rendered.
     * */
    const reportRecovered = (
      url: string,
      errors: RouteErrors,
      reported?: unknown,
    ) => {
      for (const error of new Set(errors.recovered)) {
        if (
          error !== reported &&
          error !== errors.failed?.error &&
          error !== errors.handled?.error
        ) {
          reportError(url, error, { recovered: true });
        }
      }
    };

    /**
     * A failed request answers a generic page: the error itself goes to the report,
     * never to the visitor.
     * */
    const failRequest = (ctx: Context, errors: RouteErrors, error: unknown) => {
      reportError(ctx.req.url, error);
      reportRecovered(ctx.req.url, errors, error);
      return ctx.html(INTERNAL_ERROR_HTML, 500);
    };

    /**
     * Runs a render in its two contexts: the request store, read by fetch clients and renderers,
     * and its own record of route errors.
     * Both are plain objects the server keeps: a stream outlives their async context.
     * */
    const render = <T>(ctx: Context, errors: RouteErrors, run: () => T) => {
      const context: RenderContext = {
        headers: Object.fromEntries(ctx.req.raw.headers),
        url: ctx.req.url,
      };
      return withSsrContext(context, () => withRouteErrors(errors, run));
    };

    const renderPage = async (url: URL, ctx: Context, errors: RouteErrors) => {
      const { head = "", html } = await render(ctx, errors, () => {
        return renderToString(url, ssrOptions());
      });

      const outcome = resolveRenderOutcome(errors);

      if (outcome && "error" in outcome) {
        throw outcome.error;
      }

      reportRecovered(ctx.req.url, errors);

      return {
        page: [injectHead(htmlStart, head), html ?? "", htmlEnd].join(""),
        status: outcome?.status ?? 200,
      };
    };

    const app = new Hono({ strict: false });

    // Static files win over routes, as they do in vite dev and behind a reverse proxy.
    // This covers hashed assets/ (JS, CSS, images, fonts, .map siblings) and public/ files.
    app.use(async (ctx, next) => {
      if (!["GET", "HEAD"].includes(ctx.req.method)) {
        return next();
      }

      const asset = assets.get(ctx.req.path);

      if (!asset) {
        return next();
      }

      return new Response(
        ctx.req.method === "HEAD" ? null : (asset.buffer as never),
        {
          headers: {
            "Content-Type": asset.contentType,
            "Content-Length": String(asset.size),
            "Cache-Control": asset.cacheControl,
          },
        },
      );
    });

    for (const { pathPattern, renderMode } of routeMap) {
      app.get(join(base, pathPattern), async (ctx) => {
        const url = new URL(ctx.req.url);
        const errors: RouteErrors = { recovered: [] };

        try {
          if (renderMode === "string" && typeof renderToString === "function") {
            const { page, status } = await renderPage(url, ctx, errors);
            return ctx.html(page, status as never);
          }

          if (renderMode === "stream" && typeof renderToStream === "function") {
            const { readable, writable } = new TransformStream();
            const stream = new StreamingApi(writable, readable);

            /**
             * Rendered up to the shell before the response starts, while its status can still change:
             * - a redirect thrown while the route resolves reaches the catch below as a redirect;
             * - a route failure before the shell fails the request;
             * - an error file rendered before the shell sets the status.
             * */
            const rendered = await render(ctx, errors, () => {
              return renderToStream(url, ssrOptions(), stream as never);
            });

            const outcome = resolveRenderOutcome(errors);

            if (outcome && "error" in outcome) {
              // nothing written yet, so the render is dropped rather than streamed
              await rendered.html.cancel().catch(() => {});
              throw outcome.error;
            }

            ctx.header("Content-Type", "text/html");

            /**
             * From here on the response has started:
             * the status and opening HTML are already on the wire,
             * so a failure while streaming can only be reported.
             * That includes a route failure recorded past the shell, where Solid resolves its loaders,
             * unless an error file rendered it.
             * Error handling past the shell is the framework's and the page's own.
             * */
            void (async () => {
              let error: unknown;

              try {
                const { head = "", html } = rendered;
                await stream.write(injectHead(htmlStart, head));
                await stream.pipe(html);
                await stream.write(htmlEnd);
              } catch (e) {
                error = e;
              } finally {
                await stream.close();
              }

              if (error === undefined) {
                const late = resolveRenderOutcome(errors);
                if (late && "error" in late) {
                  error = late.error;
                }
              }

              if (error !== undefined) {
                reportError(ctx.req.url, error);
              }

              reportRecovered(ctx.req.url, errors, error);
            })();

            return ctx.newResponse(
              stream.responseReadable,
              (outcome?.status ?? 200) as never,
            );
          }

          return ctx.html("<h1>501: Not Implemented</h1>", 501);
        } catch (error) {
          // a thrown Response is a redirect; other errors fail the request
          if (error instanceof Response) {
            return respondWithRedirect(ctx, error);
          }
          return failRequest(ctx, errors, error);
        }
      });
    }

    app.get("/*", async (ctx) => {
      if (typeof renderToString !== "function") {
        return ctx.notFound();
      }

      const errors: RouteErrors = { recovered: [] };

      // render 404 page
      try {
        const { page } = await renderPage(new URL(ctx.req.url), ctx, errors);
        return ctx.html(page, 404);
      } catch (error) {
        if (error instanceof Response) {
          return respondWithRedirect(ctx, error);
        }
        return failRequest(ctx, errors, error);
      }
    });

    return app;
  };

  /**
   * Build an in-memory asset graph, loading asset content into memory.
   * The asset graph always includes every built asset URL so the SSR server
   * can correctly recognize static asset requests.
   *
   * Two roots, each directory being its own allowlist - nothing else in the bundle root is served:
   *   - assets/ - emitted by vite with content hashes, served at base/assets/, cacheable forever
   *   - public/ - copied verbatim from the folder's public dir, served at base/, names are stable so clients must revalidate
   * */
  const loadAssets = async (root: string) => {
    // Resolve HTTP Content-Type from the asset's file extension.
    const contentTypeResolver = (filePath: string) => {
      const ext = extname(filePath).toLowerCase();
      return MIME_TYPES[ext] || "application/octet-stream";
    };

    // Map from URL path (as used in requests) to asset metadata.
    const assetCache = new Map<string, AssetInfo>();

    const roots = [
      {
        folder: "assets",
        prefix: join(base, "assets"),
        cacheControl: "public, max-age=31536000, immutable",
      },
      {
        folder: "public",
        prefix: base,
        cacheControl: "no-cache",
      },
    ];

    for (const { folder, prefix, cacheControl } of roots) {
      const cwd = resolve(root, folder);

      const readable = await access(cwd, constants.F_OK).then(
        () => true,
        () => false,
      );

      if (!readable) {
        continue;
      }

      const files = await glob("**", {
        cwd,
        onlyFiles: true,
        absolute: false,
      });

      for (const file of files) {
        const buffer = new Uint8Array(await readFile(resolve(cwd, file)));
        assetCache.set(join(prefix, file), {
          file,
          buffer,
          contentType: contentTypeResolver(file),
          size: buffer.length,
          cacheControl,
        });
      }
    }

    return assetCache;
  };

  const createNodeListener = (app: FetchApp | NodeApp): NodeListener => {
    return typeof (app as FetchApp).fetch === "function"
      ? getRequestListener((app as FetchApp).fetch)
      : (app as NodeApp).callback();
  };

  /**
   * The folder's complete request surface as a single node:http listener:
   * API requests under `backend.base` and ones in `backend.alias` go to the bundled backend,
   * everything else to the SSR app.
   * `startServer` binds it to a port/socket; `dist/run.js` mounts it next to other folders.
   * */
  const createListener = async (): Promise<NodeListener> => {
    const {
      backendApp,
    }: {
      backendApp: FetchApp | NodeApp;
    } = await import(`${root}/app.js`);

    const ssrApp = await createApp();

    const ssrListener = createNodeListener(ssrApp as never);

    const backendListener = backendApp
      ? createNodeListener(backendApp as never)
      : undefined;

    const aliasPatterns = compileAliasPatterns(backendAliasPatterns);

    return (req, res) => {
      if (!backendListener) {
        return ssrListener(req, res);
      }
      const path = new URL(req.url ?? "/", ssrOrigin).pathname;
      return aliasPatterns.some((regexp) => regexp.test(path)) ||
        matchBase(backendBase, path)
        ? backendListener(req, res)
        : ssrListener(req, res);
    };
  };

  return {
    createApp,
    createListener,
  };
};
