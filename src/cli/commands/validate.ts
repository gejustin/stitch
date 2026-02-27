/**
 * validate.ts — Validate command.
 *
 * Checks all specs and tokens for schema/reference errors without compiling.
 */

import type { Command } from "commander";

export function registerValidateCommand(program: Command): void {
	program
		.command("validate")
		.description("Validate specs and tokens without compiling")
		.option("--json", "output as JSON")
		.action(async (_opts) => {
			try {
				// TODO: loadConfig(process.cwd()) + create StitchEngine
				// const config = await loadConfig(process.cwd());
				// const engine = new StitchEngine(config);
				// const summary = await engine.validate();

				// if (opts.json) {
				// 	console.log(JSON.stringify(summary, null, 2));
				// } else {
				// 	console.log(formatValidation(summary));
				// }
				// process.exit(summary.valid ? 0 : 1);

				console.error("Engine not yet implemented.");
				process.exit(3);
			} catch (err) {
				console.error(String(err));
				process.exit(3);
			}
		});
}
