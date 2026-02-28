/**
 * validate.ts — Validate command.
 *
 * Checks all specs and tokens for schema/reference errors without compiling.
 */

import type { Command } from "commander";
import { loadConfig } from "../../core/config.js";
import { StitchEngine } from "../../core/engine.js";
import { ExitCode } from "../exit-codes.js";
import { formatValidation } from "../format.js";

/** Exported action for lazy-loading from CLI entry point */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function validateAction(opts: any): Promise<void> {
  try {
    const config = await loadConfig(process.cwd());
    const engine = new StitchEngine(config);
    const summary = await engine.validate();

    if (opts.json) {
      console.log(JSON.stringify(summary, null, 2));
    } else {
      const output = formatValidation(summary);
      if (summary.valid) {
        console.log(output);
      } else {
        console.error(output);
      }
    }

    process.exit(summary.valid ? ExitCode.SUCCESS : ExitCode.ERROR);
  } catch (err) {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(ExitCode.CONFIG_ERROR);
  }
}

export function registerValidateCommand(program: Command): void {
  program
    .command("validate")
    .description("Validate specs and tokens without compiling")
    .option("-j, --json", "output as JSON")
    .action(validateAction);
}
