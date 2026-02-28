/**
 * state.ts — State export/import CLI commands.
 *
 * Terraform-style subcommand grouping: `stitch state export`, `stitch state import`.
 */

import { join } from "node:path";
import type { Command } from "commander";
import { CacheStore } from "../../core/cache.js";
import { loadConfig } from "../../core/config.js";
import { StateExporter } from "../../core/state-export.js";
import { StateManager } from "../../core/state.js";
import { ExitCode } from "../exit-codes.js";

/** Exported action for lazy-loading from CLI entry point */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function stateExportAction(opts: any): Promise<void> {
  try {
    const config = await loadConfig(process.cwd());
    const stateDir = join(config.rootDir, ".stitch");
    const cacheDir = join(stateDir, "cache");

    const exporter = new StateExporter(
      new StateManager(stateDir),
      new CacheStore(cacheDir),
      config.name,
    );

    const bundle = await exporter.exportBundle({
      component: opts.component,
      output: opts.output,
    });

    const compCount = Object.keys(bundle.state.components).length;
    if (compCount === 0 && opts.component) {
      console.error(`warning: component '${opts.component}' not found`);
    }
    console.log(`Exported ${compCount} component(s) to ${opts.output}`);
  } catch (err) {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(ExitCode.ERROR);
  }
}

/** Exported action for lazy-loading from CLI entry point */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function stateImportAction(
  path: string,
  opts: any,
): Promise<void> {
  try {
    const config = await loadConfig(process.cwd());
    const stateDir = join(config.rootDir, ".stitch");
    const cacheDir = join(stateDir, "cache");

    const exporter = new StateExporter(
      new StateManager(stateDir),
      new CacheStore(cacheDir),
      config.name,
    );

    const { imported, skipped } = await exporter.importBundle(path, {
      component: opts.component,
      force: opts.force,
    });

    if (imported.length > 0) {
      console.log(`Imported: ${imported.join(", ")}`);
    }
    if (skipped.length > 0) {
      console.log(
        `Skipped (locked): ${skipped.join(", ")} — use --force to overwrite`,
      );
    }
    if (imported.length === 0 && skipped.length === 0) {
      console.log("Nothing to import.");
    }
  } catch (err) {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(ExitCode.ERROR);
  }
}

export function registerStateCommand(program: Command): void {
  const stateCmd = program.command("state").description("Manage build state");

  stateCmd
    .command("export")
    .description("Export state + artifacts to a portable bundle")
    .option("-o, --output <path>", "output file path", "stitch-export.json")
    .option("-c, --component <name>", "export specific component only")
    .action(stateExportAction);

  stateCmd
    .command("import <path>")
    .description("Import state + artifacts from an export bundle")
    .option("-c, --component <name>", "import specific component only")
    .option("-f, --force", "overwrite locked components")
    .action(stateImportAction);
}
