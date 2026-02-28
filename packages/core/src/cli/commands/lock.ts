/**
 * lock.ts — Lock/unlock commands.
 *
 * Marks components as approved (lock) or reopens them for recompile (unlock).
 * Supports per-artifact granularity via --artifact flag.
 */

import { join } from "node:path";
import type { Command } from "commander";
import type { ArtifactKind } from "../../types.js";
import { loadConfig } from "../../core/config.js";
import { StateManager } from "../../core/state.js";
import { ExitCode } from "../exit-codes.js";

function formatLockTarget(
  component: string,
  target?: string,
  artifact?: string,
): string {
  let msg = component;
  if (target) msg += ` (${target})`;
  if (artifact) msg += ` [${artifact}]`;
  return msg;
}

export function registerLockCommand(program: Command): void {
  program
    .command("lock <component>")
    .description("Lock a component — skip on recompile")
    .option("-t, --target <name>", "lock for specific target only")
    .option("--artifact <kind>", "lock specific artifact: component | stories")
    .option("-a, --all", "lock all targets")
    .action(async (component: string, opts) => {
      try {
        const config = await loadConfig(process.cwd());
        const stateDir = join(config.rootDir, ".stitch");
        const state = new StateManager(stateDir);
        const artifact = opts.artifact as ArtifactKind | undefined;

        await state.lockComponent(component, opts.target, artifact);
        console.log(
          `Locked ${formatLockTarget(component, opts.target, opts.artifact)}`,
        );
      } catch (err) {
        console.error(err instanceof Error ? err.message : String(err));
        process.exit(ExitCode.ERROR);
      }
    });
}

export function registerUnlockCommand(program: Command): void {
  program
    .command("unlock <component>")
    .description("Unlock a component — include in next compile")
    .option("-t, --target <name>", "unlock for specific target only")
    .option(
      "--artifact <kind>",
      "unlock specific artifact: component | stories",
    )
    .option("-a, --all", "unlock all targets")
    .action(async (component: string, opts) => {
      try {
        const config = await loadConfig(process.cwd());
        const stateDir = join(config.rootDir, ".stitch");
        const state = new StateManager(stateDir);
        const artifact = opts.artifact as ArtifactKind | undefined;

        await state.unlockComponent(component, opts.target, artifact);
        console.log(
          `Unlocked ${formatLockTarget(component, opts.target, opts.artifact)}`,
        );
      } catch (err) {
        console.error(err instanceof Error ? err.message : String(err));
        process.exit(ExitCode.ERROR);
      }
    });
}
