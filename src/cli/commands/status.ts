/**
 * status.ts — Status command.
 *
 * Shows component build state: locked, cached, spec-changed.
 */

import type { Command } from "commander";

export function registerStatusCommand(program: Command): void {
	program
		.command("status")
		.description("Show component build status")
		.option("--target <name>", "filter by target")
		.option("--json", "output as JSON")
		.action(async (_opts) => {
			try {
				// TODO: loadConfig(process.cwd()) + create StitchEngine
				// const config = await loadConfig(process.cwd());
				// const engine = new StitchEngine(config);
				// const result = await engine.status({ target: opts.target });

				// if (opts.json) {
				// 	console.log(JSON.stringify(result, null, 2));
				// } else {
				// 	console.log(formatStatusTable(result));
				// }

				console.error("Engine not yet implemented.");
				process.exit(3);
			} catch (err) {
				console.error(String(err));
				process.exit(3);
			}
		});
}
