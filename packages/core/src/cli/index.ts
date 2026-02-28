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

import { createRequire } from "node:module";
import { Command } from "commander";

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
