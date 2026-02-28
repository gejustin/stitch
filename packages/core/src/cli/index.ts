#!/usr/bin/env node
/**
 * index.ts — CLI entry point.
 *
 * Parses args via Commander, dispatches to commands.
 * No business logic lives here.
 */

import { Command } from "commander";
import { registerCompileCommand } from "./commands/compile.js";
import { registerInitCommand } from "./commands/init.js";
import { registerLockCommand, registerUnlockCommand } from "./commands/lock.js";
import { registerRollbackCommand } from "./commands/rollback.js";
import { registerStateCommand } from "./commands/state.js";
import { registerStatusCommand } from "./commands/status.js";
import { registerValidateCommand } from "./commands/validate.js";

const program = new Command()
  .name("stitch")
  .description("Design engine. Specs in, code out.")
  .version("0.1.0");

registerInitCommand(program);
registerCompileCommand(program);
registerStatusCommand(program);
registerLockCommand(program);
registerUnlockCommand(program);
registerRollbackCommand(program);
registerStateCommand(program);
registerValidateCommand(program);

program.parse();
