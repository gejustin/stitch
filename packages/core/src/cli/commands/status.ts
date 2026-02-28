/**
 * status.ts — Status command.
 *
 * Shows component build state: locked, cached, spec-changed.
 */

import type { Command } from "commander";
import { loadConfig } from "../../core/config.js";
import { StitchEngine } from "../../core/engine.js";
import { ExitCode } from "../exit-codes.js";
import { formatStatusTable } from "../format.js";

/** Exported action for lazy-loading from CLI entry point */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function statusAction(opts: any): Promise<void> {
  try {
    const config = await loadConfig(process.cwd());

    if (opts.target && !config.targets[opts.target]) {
      const available = Object.keys(config.targets).join(", ");
      console.error(
        `warning: target '${opts.target}' not found. Available: ${available}`,
      );
    }

    const engine = new StitchEngine(config);
    const result = await engine.status();

    // Filter by target when specified
    if (opts.target) {
      for (const comp of result.components) {
        comp.targets = comp.targets.filter(
          (t: { target: string }) => t.target === opts.target,
        );
      }
      // Remove components with no matching targets
      result.components = result.components.filter(
        (c: { targets: unknown[] }) => c.targets.length > 0,
      );
    }

    if (opts.json) {
      console.log(JSON.stringify(result, null, 2));
    } else {
      console.log(formatStatusTable(result));
    }
  } catch (err) {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(ExitCode.CONFIG_ERROR);
  }
}

export function registerStatusCommand(program: Command): void {
  program
    .command("status")
    .description("Show component build status")
    .option("-t, --target <name>", "filter by target")
    .option("-j, --json", "output as JSON")
    .action(statusAction);
}
