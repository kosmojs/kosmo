import { chmod, unlink } from "node:fs/promises";
import { createServer } from "node:http";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs, styleText } from "node:util";

import { ssrServerFactory } from "kosmojs/ssr";

import { routeMap } from "{{ createImport 'lib' 'ssr/routes' }}";
import {
  backendAliasPatterns,
  backendBase,
  base,
} from "{{ createImport 'libCore' }}";

/**
 * A production server: frameworks pick their builds by NODE_ENV,
 * and React's development build, say, is slower and puts stack traces into rendered HTML.
 * Set before the app bundle is imported; an explicit value is kept.
 * */
process.env.NODE_ENV ??= "production";

const { createListener, createApp } = ssrServerFactory({
  root: import.meta.dirname,
  base,
  backendBase,
  backendAliasPatterns,
  routeMap,
});

export { createApp, createListener };

export const startServer = async ({
  host,
  sock,
  port,
}: {
  host?: string | undefined;
  sock?: string | undefined;
  port?: string | number | undefined;
}) => {
  if (![sock, port].some(Boolean)) {
    throw new Error("Please provide either -p/--port or -s/--sock");
  }

  if (sock) {
    // Clean up any stale socket file before binding.
    await unlink(sock).catch((error) => {
      if (error.code === "ENOENT") {
        return;
      }
      console.error(error.message);
      process.exit(1);
    });
  }

  console.log(
    `\n  ➜ Starting SSR Server ${styleText(["dim"], "[ %s ]")}`,
    sock ? sock : `${host || ""}:${port}`,
  );

  const server = createServer(await createListener());

  server.listen(
    {
      ...(host ? { host } : {}),
      ...(port ? { port } : {}),
      ...(sock ? { path: sock } : {}),
    },
    () => {
      if (sock) {
        // Make Unix socket world-writable so other processes (e.g. a reverse proxy)
        // can connect without permission issues.
        chmod(sock, 0o777).catch((err) => {
          console.error("Failed to chmod socket:", err);
        });
      }
      console.log("\n  ➜ Server Started ✨");
    },
  );

  return server;
};

const isMain = fileURLToPath(import.meta.url) === resolve(process.argv[1]);

if (isMain) {
  /**
   * Parse CLI arguments so this file can be used both as a module
   * and a standalone executable
   * */
  const {
    values: { host, port, sock },
  } = parseArgs({
    options: {
      host: {
        type: "string",
        short: "h",
      },
      port: {
        type: "string",
        short: "p",
      },
      sock: {
        type: "string",
        short: "s",
      },
    },
  });

  try {
    await startServer({ host, sock, port });
  } catch (error: any) {
    console.error(styleText("red", "✗ Failed starting SSR server"));
    console.error(error);
    process.exit(1);
  }
}
