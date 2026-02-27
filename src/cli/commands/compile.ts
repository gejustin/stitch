/**
 * compile.ts — Compile command.
 *
 * Thin: parses args into CompileRequest, subscribes to engine events,
 * formats output, exits with appropriate code.
 *
 * Event handling pattern (wired once engine exists):
 *   engine.on("component:done", e => console.log(formatCompileResult(e.result)))
 *   engine.on("*", e => opts.json && console.log(formatEvent(e)))
 */

import type { Command } from "commander";
import type { CompileRequest } from "../../types";

/** Exit codes: 0=ok, 1=compile fail, 2=spec error, 3=config error, 130=interrupted */
const EXIT = { OK: 0, COMPILE: 1, SPEC: 2, CONFIG: 3, INTERRUPTED: 130 } as const;

export function registerCompileCommand(program: Command): void {
	program
		.command("compile")
		.description("Compile specs into code")
		.option("--target <name>", "single target")
		.option("--component <name>", "single component (enables streaming)")
		.option("--force", "ignore cache + locks")
		.option("--dry-run", "show what would change")
		.option("--concurrency <n>", "max parallel AI requests", "8")
		.option("--verbose", "full component list even for large builds")
		.option("--json", "NDJSON streaming events")
		.option("--no-validate", "skip post-generation typecheck")
		.option("--timeout <seconds>", "per-component AI timeout", "180")
		.action(async (opts) => {
			const request: CompileRequest = {
				target: opts.target,
				component: opts.component,
				force: opts.force ?? false,
				dryRun: opts.dryRun ?? false,
				concurrency: Number.parseInt(opts.concurrency, 10),
				timeout: Number.parseInt(opts.timeout, 10),
				noValidate: !opts.validate,
			};

			try {
				// TODO: loadConfig(process.cwd()) + create StitchEngine
				// const config = await loadConfig(process.cwd());
				// const engine = new StitchEngine(config);
				// const summary = await engine.compile(request);
				// console.log(formatSummary(summary));
				// process.exit(summary.totals.failed > 0 ? EXIT.COMPILE : EXIT.OK);

				console.error("Engine not yet implemented. CompileRequest:", JSON.stringify(request));
				process.exit(EXIT.CONFIG);
			} catch (err) {
				if (opts.json) {
					console.log(JSON.stringify({ type: "error", message: String(err) }));
				} else {
					console.error(String(err));
				}
				process.exit(EXIT.CONFIG);
			}
		});
}
