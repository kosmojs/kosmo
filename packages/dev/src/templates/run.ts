#!/usr/bin/env node

import { pathToFileURL } from "node:url";

/**
 * Serves every built source folder from a single process.
 *
 * Written by `kosmo build` into the dist directory; `kosmo preview` restarts it after each rebuild.
 *
 *   node dist/run.js -p 4556
 *   node dist/run.js -s /tmp/app.sock
 *
 * Folders are discovered at startup from `dist/<folder>/kosmo.json`,
 * so a partial build (`kosmo build admin`) never leaves a stale folder table behind,
 * and removing a folder's dist directory is enough to stop serving it.
 *
 * Per folder:
 *   - SSR folders mount `ssr/server.js` - one listener for pages, assets and the bundled API.
 *   - CSR folders mount `api/listener.js` for the API and serve `client/` statically from memory,
 *     with the SPA fallback to index.html for unmatched page URLs.
 *
 * Requests are routed with the same rules as the dev server,
 * `createDispatcher` from `kosmojs`: aliases first, then the most specific base.
 *
 * Authored as TypeScript, deployed with types stripped;
 * */

import {
  access,
  chmod,
  constants,
  readdir,
  readFile,
  unlink,
} from "node:fs/promises";
import type { IncomingMessage, Server, ServerResponse } from "node:http";
import { createServer } from "node:http";
import { extname, join, posix, resolve } from "node:path";
import { parseArgs, styleText } from "node:util";

import {
  compileAliasPatterns,
  createDispatcher,
  DEFAULT_HOST,
  type DispatchEntry,
  MIME_TYPES,
  type SourceFolderManifest,
  sortByBase,
} from "kosmojs";

/**
 * A production server: frameworks pick their builds by NODE_ENV,
 * and React's development build, say, is slower and puts stack traces into rendered HTML.
 * Set before the app bundle is imported; an explicit value is kept.
 * */
process.env.NODE_ENV ??= "production";

type NodeListener = (req: IncomingMessage, res: ServerResponse) => void;

type Folder = SourceFolderManifest & {
  dir: string;
};

type Handler = DispatchEntry<NodeListener> & {
  name: string;
};

type StaticFile = {
  buffer: Buffer;
  headers: Record<string, string>;
};

const ROOT = import.meta.dirname;

const contentTypeFor = (file: string): string => {
  return MIME_TYPES[extname(file).toLowerCase()] || "application/octet-stream";
};

const readFolders = async (): Promise<Array<Folder>> => {
  const folders: Array<Folder> = [];

  for (const entry of await readdir(ROOT, { withFileTypes: true })) {
    if (!entry.isDirectory()) {
      continue;
    }

    const dir = join(ROOT, entry.name);
    const manifestFile = join(dir, "kosmo.json");

    const manifestFileExists = await access(manifestFile, constants.F_OK).then(
      () => true,
      () => false,
    );

    if (!manifestFileExists) {
      // not a kosmo folder, ignore
      continue;
    }

    const { default: manifest } = await import(manifestFile, {
      with: { type: "json" },
    });

    folders.push({ dir, ...(manifest as SourceFolderManifest) });
  }

  return folders;
};

/**
 * In-memory static server for a CSR folder's `client/` output.
 * Everything is read once at startup; Vite hashes the files under `assets/`,
 * so those are served as immutable, the rest as revalidate-always.
 * */
const createStaticListener = async (
  dir: string,
  base: string,
): Promise<NodeListener> => {
  const files = new Map<string, StaticFile>();

  const walk = async (path: string, prefix: string) => {
    for (const entry of await readdir(path, { withFileTypes: true })) {
      // Vite's build manifest is not a public file
      if (entry.name === ".vite") {
        continue;
      }

      const file = join(path, entry.name);
      const url = posix.join(prefix, entry.name);

      if (entry.isDirectory()) {
        await walk(file, url);
        continue;
      }

      const buffer = await readFile(file);

      files.set(url, {
        buffer,
        headers: {
          "Content-Type": contentTypeFor(entry.name),
          "Content-Length": String(buffer.length),
          "Cache-Control": url.startsWith(posix.join(base, "assets/"))
            ? "public, max-age=31536000, immutable"
            : "no-cache",
        },
      });
    }
  };

  await walk(dir, base);

  const index = files.get(posix.join(base, "index.html"));

  const assetsDir = posix.join(base, "assets/");

  return (req, res) => {
    if (!["GET", "HEAD"].includes(req.method ?? "")) {
      res.writeHead(405, { Allow: "GET, HEAD" });
      res.end();
      return;
    }

    let pathname: string;

    try {
      // files are keyed by their names on disk, the URL carries them percent-encoded
      pathname = decodeURIComponent(
        new URL(req.url ?? "/", "http://localhost").pathname,
      );
    } catch {
      res.writeHead(400, { "Content-Type": "text/plain" });
      res.end("400: Bad Request");
      return;
    }

    // a real file wins; a missing hashed asset is a 404, not a page,
    // anything else is a client route, resolved by the client router
    const file =
      files.get(pathname) ||
      (pathname.startsWith(assetsDir) ? undefined : index);

    if (!file) {
      res.writeHead(404, { "Content-Type": "text/plain" });
      res.end("404: Not Found");
      return;
    }

    res.writeHead(200, file.headers);
    res.end(req.method === "HEAD" ? undefined : file.buffer);
  };
};

const mountFolders = async (
  folders: Array<Folder>,
): Promise<Array<Handler>> => {
  const handlers: Array<Handler> = [];

  for (const { dir, name, frontend, backend } of folders) {
    const aliasPatterns = compileAliasPatterns(backend?.aliasPatterns);

    if (frontend?.ssr) {
      // ssr/server.js bundles the backend
      const { createListener } = (await import(
        resolve(dir, "ssr", "server.js")
      )) as { createListener: () => Promise<NodeListener> };

      const listener = await createListener();

      handlers.push({
        name,
        base: frontend.base as string,
        target: listener,
      });

      if (backend) {
        handlers.push({
          name,
          base: backend.base,
          aliasPatterns,
          target: listener,
        });
      }

      continue;
    }

    if (backend) {
      const { default: listener } = (await import(
        join(dir, "api", "listener.js")
      )) as { default: NodeListener };
      handlers.push({
        name,
        base: backend.base,
        aliasPatterns,
        target: listener,
      });
    }

    if (frontend) {
      const listener = await createStaticListener(
        join(dir, "client"),
        frontend.base,
      );
      handlers.push({ name, base: frontend.base, target: listener });
    }
  }

  return handlers;
};

export const createListener = async (): Promise<NodeListener> => {
  const folders = await readFolders();

  if (!folders.length) {
    throw new Error(`No built source folders found in ${ROOT}`);
  }

  const handlers = await mountFolders(folders);

  for (const { name, base } of sortByBase(handlers, ({ base }) => base)) {
    console.log(`  ${base.padEnd(24)} -> ${name}`);
  }

  const dispatch = createDispatcher(handlers);

  return (req, res) => {
    const { pathname } = new URL(req.url ?? "/", "http://localhost");

    const listener = dispatch(pathname);

    if (listener) {
      listener(req, res);
      return;
    }

    res.writeHead(404, { "Content-Type": "text/html" });
    res.end("<h1>404: Not Found</h1>");
  };
};

export const startServer = async ({
  host,
  port,
  sock,
}: {
  host?: string | undefined;
  port?: string | number | undefined;
  sock?: string | undefined;
}): Promise<Server> => {
  if (![port, sock].some(Boolean)) {
    throw new Error("Please provide either -p/--port or -s/--sock");
  }

  if (sock) {
    await unlink(sock).catch((error) => {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
        throw error;
      }
    });
  }

  const handles = Object.entries({ host, port, sock })
    .flatMap(([k, v]) => (v ? [`${k}: ${styleText("blue", String(v))}`] : []))
    .join("; ");

  console.log(`\n  -> Starting server [ ${handles} ]\n`);

  const server = createServer(await createListener());

  server.listen(
    {
      host: host || DEFAULT_HOST,
      ...(port ? { port: Number(port) } : {}),
      ...(sock ? { path: sock } : {}),
    },
    async () => {
      if (sock) {
        // let a reverse proxy running as another user connect
        await chmod(sock, 0o777);
      }
      console.log("\n  -> Server Started\n");
    },
  );

  return server;
};

const self = process.argv[1] //
  ? pathToFileURL(process.argv[1]).href
  : undefined;

if (import.meta.url === self) {
  const {
    values: { host, port, sock },
  } = parseArgs({
    options: {
      host: { type: "string", short: "h" },
      port: { type: "string", short: "p" },
      sock: { type: "string", short: "s" },
    },
  });

  try {
    const server = await startServer({ host, port, sock });

    // `kosmo preview` spawns this file with an IPC channel and waits to be told it is listening;
    // under a plain `node dist/run.js` there is no channel and nothing here applies
    if (process.send) {
      /**
       * The channel closing means preview is gone, however it went:
       * a `kill -9` runs none of its handlers, and nothing else would stop this process,
       * left holding the port the next preview binds.
       * */
      process.once("disconnect", () => process.exit(0));

      // preview may have gone while this process was still starting up
      if (!process.connected) {
        process.exit(0);
      }

      const report = () => process.send?.("{{ RUNNER_LISTENING }}");
      server.listening ? report() : server.once("listening", report);
    }
  } catch (error) {
    console.error("Failed starting server");
    console.error(error);
    process.exit(1);
  }
}
