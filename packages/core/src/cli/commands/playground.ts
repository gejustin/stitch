/**
 * playground.ts — Launch the Stitch playground.
 *
 * Loads config, resolves playground server via relative path (same monorepo).
 * Playground is a Bun-only package — not compiled by tsc.
 */

import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { loadConfig } from "../../core/config.js";
import type { StitchConfig } from "../../types.js";
import { ExitCode } from "../exit-codes.js";

interface PlaygroundModule {
  startPlayground: (
    config: StitchConfig,
    options: { port?: number | undefined; noOpen?: boolean | undefined },
  ) => Promise<void>;
}

export async function playgroundAction(opts: {
  port?: string;
  noOpen?: boolean;
}): Promise<void> {
  try {
    const config = await loadConfig(process.cwd());
    const port = opts.port ? Number.parseInt(opts.port, 10) : 4400;

    if (Number.isNaN(port) || port < 1) {
      console.error(
        `error: --port must be a positive integer, got '${opts.port}'`,
      );
      process.exit(ExitCode.ERROR);
    }

    // Resolve playground server relative to this file's compiled location.
    // Compiled: packages/core/dist/cli/commands/playground.js
    // Target:  packages/playground/server/index.ts
    const __dir = dirname(fileURLToPath(import.meta.url));
    const playgroundEntry = join(
      __dir,
      "..",
      "..",
      "..",
      "..",
      "playground",
      "server",
      "index.ts",
    );

    if (!existsSync(playgroundEntry)) {
      console.error(
        `Playground not found at ${playgroundEntry}. Ensure packages/playground exists.`,
      );
      process.exit(ExitCode.ERROR);
    }

    let mod: PlaygroundModule;
    try {
      mod = (await import(playgroundEntry)) as PlaygroundModule;
    } catch (err) {
      console.error(
        "Failed to load playground:",
        err instanceof Error ? err.message : String(err),
      );
      process.exit(ExitCode.ERROR);
    }

    await mod.startPlayground(config, { port, noOpen: opts.noOpen });
  } catch (err) {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(ExitCode.ERROR);
  }
}
