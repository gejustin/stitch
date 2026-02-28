/**
 * lock.ts — Lock/unlock commands.
 *
 * Marks components as approved (lock) or reopens them for recompile (unlock).
 */

import { join } from "node:path";
import type { Command } from "commander";
import { loadConfig } from "../../core/config.js";
import { StateManager } from "../../core/state.js";

export function registerLockCommand(program: Command): void {
  program
    .command("lock <component>")
    .description("Lock a component — skip on recompile")
    .option("--target <name>", "lock for specific target only")
    .option("--all", "lock all targets")
    .action(async (component: string, opts) => {
      try {
        const config = await loadConfig(process.cwd());
        const stateDir = join(config.rootDir, ".stitch");
        const state = new StateManager(stateDir);

        await state.lockComponent(component, opts.target);
        console.log(
          `Locked ${component}${opts.target ? ` (${opts.target})` : ""}`,
        );
      } catch (err) {
        console.error(err instanceof Error ? err.message : String(err));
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
    .action(async (component: string, opts) => {
      try {
        const config = await loadConfig(process.cwd());
        const stateDir = join(config.rootDir, ".stitch");
        const state = new StateManager(stateDir);

        await state.unlockComponent(component, opts.target);
        console.log(
          `Unlocked ${component}${opts.target ? ` (${opts.target})` : ""}`,
        );
      } catch (err) {
        console.error(err instanceof Error ? err.message : String(err));
        process.exit(1);
      }
    });
}
