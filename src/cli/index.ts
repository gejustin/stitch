#!/usr/bin/env bun
/**
 * index.ts — CLI entry point.
 *
 * Parses args via Commander, dispatches to commands.
 * No business logic lives here.
 */

import { Command } from "commander";
import { registerCompileCommand } from "./commands/compile";
import { registerLockCommand, registerUnlockCommand } from "./commands/lock";
import { registerStatusCommand } from "./commands/status";
import { registerValidateCommand } from "./commands/validate";

const program = new Command()
	.name("stitch")
	.description("Design engine. Specs in, code out.")
	.version("0.1.0");

registerCompileCommand(program);
registerStatusCommand(program);
registerLockCommand(program);
registerUnlockCommand(program);
registerValidateCommand(program);

program.parse();
