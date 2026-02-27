/**
 * lock.ts — Lock/unlock commands.
 *
 * Marks components as approved (lock) or reopens them for recompile (unlock).
 */

import type { Command } from "commander";

export function registerLockCommand(program: Command): void {
	program
		.command("lock <component>")
		.description("Lock a component — skip on recompile")
		.option("--target <name>", "lock for specific target only")
		.option("--all", "lock all targets")
		.action(async (_component: string, _opts) => {
			try {
				// TODO: loadConfig + StateManager.lockComponent(component, opts.target)
				console.error("Engine not yet implemented.");
				process.exit(3);
			} catch (err) {
				console.error(String(err));
				process.exit(1);
			}
		});
}

export function registerUnlockCommand(program: Command): void {
	program
		.command("unlock <component>")
		.description("Unlock a component — include in next compile")
		.option("--target <name>", "unlock for specific target only")
		.option("--all", "unlock all targets")
		.action(async (_component: string, _opts) => {
			try {
				// TODO: loadConfig + StateManager.unlockComponent(component, opts.target)
				console.error("Engine not yet implemented.");
				process.exit(3);
			} catch (err) {
				console.error(String(err));
				process.exit(1);
			}
		});
}
