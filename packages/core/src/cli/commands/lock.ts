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

const VALID_ARTIFACT_KINDS: ReadonlySet<string> = new Set([
  "component",
  "stories",
]);

function validateArtifactKind(kind: string | undefined): void {
  if (kind && !VALID_ARTIFACT_KINDS.has(kind)) {
    const valid = [...VALID_ARTIFACT_KINDS].join(", ");
    console.error(
      `error: invalid artifact kind '${kind}'. Valid kinds: ${valid}`,
    );
    process.exit(ExitCode.ERROR);
  }
}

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

async function resolveComponents(
  state: StateManager,
  component: string | undefined,
  all: boolean,
): Promise<string[]> {
  if (all) {
    const buildState = await state.load();
    const names = Object.keys(buildState.components);
    if (names.length === 0) {
      console.error("No components in state — nothing to lock/unlock.");
      process.exit(ExitCode.ERROR);
    }
    return names;
  }
  if (!component) {
    console.error("Specify a component name, or use --all.");
    process.exit(ExitCode.ERROR);
  }
  return [component];
}

/** Exported action for lazy-loading from CLI entry point */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function lockAction(
  component: string | undefined,
  opts: any,
): Promise<void> {
  try {
    validateArtifactKind(opts.artifact);
    const config = await loadConfig(process.cwd());
    const stateDir = join(config.rootDir, ".stitch");
    const state = new StateManager(stateDir);
    const artifact = opts.artifact as ArtifactKind | undefined;
    const names = await resolveComponents(state, component, opts.all);

    const buildState = await state.load();
    for (const name of names) {
      await state.lockComponent(name, opts.target, artifact);
      console.log(
        `Locked ${formatLockTarget(name, opts.target, opts.artifact)}`,
      );
      if (!buildState.components[name]) {
        console.error(`warning: component '${name}' not found in state`);
      }
    }
  } catch (err) {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(ExitCode.ERROR);
  }
}

/** Exported action for lazy-loading from CLI entry point */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function unlockAction(
  component: string | undefined,
  opts: any,
): Promise<void> {
  try {
    validateArtifactKind(opts.artifact);
    const config = await loadConfig(process.cwd());
    const stateDir = join(config.rootDir, ".stitch");
    const state = new StateManager(stateDir);
    const artifact = opts.artifact as ArtifactKind | undefined;
    const names = await resolveComponents(state, component, opts.all);

    const buildState = await state.load();
    for (const name of names) {
      await state.unlockComponent(name, opts.target, artifact);
      console.log(
        `Unlocked ${formatLockTarget(name, opts.target, opts.artifact)}`,
      );
      if (!buildState.components[name]) {
        console.error(`warning: component '${name}' not found in state`);
      }
    }
  } catch (err) {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(ExitCode.ERROR);
  }
}

export function registerLockCommand(program: Command): void {
  program
    .command("lock [component]")
    .description("Lock a component — skip on recompile")
    .option("-t, --target <name>", "lock for specific target only")
    .option("--artifact <kind>", "lock specific artifact: component | stories")
    .option("-a, --all", "lock all components")
    .action(lockAction);
}

export function registerUnlockCommand(program: Command): void {
  program
    .command("unlock [component]")
    .description("Unlock a component — include in next compile")
    .option("-t, --target <name>", "unlock for specific target only")
    .option(
      "--artifact <kind>",
      "unlock specific artifact: component | stories",
    )
    .option("-a, --all", "unlock all components")
    .action(unlockAction);
}
