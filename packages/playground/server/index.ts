/**
 * Playground server entry — launches API server (Bun.serve) + Vite dev server.
 */

import { join } from "node:path";
import { StitchEngine } from "@gejustin/stitch/engine";
import type { StitchConfig } from "@gejustin/stitch";
import { createContext } from "./context";
import { handleApiRequest } from "./routes/api";

export interface PlaygroundOptions {
  port?: number;
  noOpen?: boolean;
}

export async function startPlayground(
  config: StitchConfig,
  options: PlaygroundOptions = {},
): Promise<void> {
  const port = options.port ?? 4400;
  const apiPort = port + 1;

  // Create engine + context
  const engine = new StitchEngine(config);
  const ctx = createContext(config, engine);

  // Start API server — high idle timeout for SSE long-polling
  Bun.serve({
    port: apiPort,
    idleTimeout: 255,
    fetch(req) {
      return handleApiRequest(req, ctx);
    },
  });

  console.log(`API server listening on http://localhost:${apiPort}`);

  // Start Vite dev server
  const { createServer } = await import("vite");
  const playgroundRoot = join(import.meta.dir, "..");
  const vite = await createServer({
    root: playgroundRoot,
    configFile: join(playgroundRoot, "vite.config.ts"),
    server: {
      port,
      proxy: {
        "/api": `http://localhost:${apiPort}`,
      },
    },
  });

  await vite.listen();
  console.log(`Playground running at http://localhost:${port}`);

  // Auto-open browser
  if (!options.noOpen) {
    const { exec } = await import("node:child_process");
    const url = `http://localhost:${port}`;
    const cmd =
      process.platform === "darwin"
        ? `open "${url}"`
        : process.platform === "win32"
          ? `start "${url}"`
          : `xdg-open "${url}"`;
    exec(cmd);
  }

  // Keep process alive
  await new Promise(() => {});
}
