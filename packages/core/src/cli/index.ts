#!/usr/bin/env node
/**
 * index.ts — CLI entry point.
 *
 * Parses args via Commander, dispatches to commands.
 * No business logic lives here.
 *
 * Command modules are dynamically imported so that `stitch status`
 * doesn't pay the cost of loading AI SDK, TypeScript, etc.
 */

import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Command } from "commander";

// Build guard — if running from dist/ and key modules are missing, bail early
const __dir = dirname(fileURLToPath(import.meta.url));
if (!existsSync(join(__dir, "commands"))) {
  console.error("Build output not found. Run `bun run build` first.");
  process.exit(1);
}

const require = createRequire(import.meta.url);
const pkg = require("../../../package.json") as { version: string };

const program = new Command()
  .name("stitch")
  .description("Design engine. Specs in, code out.")
  .version(pkg.version);

async function main() {
  const [init, compile, status, lock, rollback, state, validate] =
    await Promise.all([
      import("./commands/init.js"),
      import("./commands/compile.js"),
      import("./commands/status.js"),
      import("./commands/lock.js"),
      import("./commands/rollback.js"),
      import("./commands/state.js"),
      import("./commands/validate.js"),
    ]);

  init.registerInitCommand(program);
  compile.registerCompileCommand(program);
  status.registerStatusCommand(program);
  lock.registerLockCommand(program);
  lock.registerUnlockCommand(program);
  rollback.registerRollbackCommand(program);
  state.registerStateCommand(program);
  validate.registerValidateCommand(program);

  program.parse();
}

main();
