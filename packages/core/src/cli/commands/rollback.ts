/**
 * rollback.ts — Rollback command.
 *
 * Restores previous generation from history. Writes files immediately.
 * Unlocks all artifacts — user must re-approve after rollback.
 */

import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import type { Command } from "commander";
import { CacheStore } from "../../core/cache.js";
import { loadConfig } from "../../core/config.js";
import { rollbackNotFound } from "../../core/errors.js";
import { StateManager } from "../../core/state.js";
import { ExitCode } from "../exit-codes.js";

export function registerRollbackCommand(program: Command): void {
  program
    .command("rollback <component>")
    .description("Restore previous generation from history")
    .option("-t, --target <name>", "target to rollback", "react")
    .option("-n, --dry-run", "show what would be restored without writing")
    .action(async (component: string, opts) => {
      try {
        const config = await loadConfig(process.cwd());
        const stateDir = join(config.rootDir, ".stitch");
        const cacheDir = join(stateDir, "cache");
        const stateManager = new StateManager(stateDir);
        const cacheStore = new CacheStore(cacheDir);
        const targetName = opts.target ?? "react";
        const targetConfig = config.targets[targetName];

        if (!targetConfig) {
          console.error(`Unknown target: ${targetName}`);
          process.exit(ExitCode.ERROR);
        }

        let restoredCacheKey: string | null = null;

        await stateManager.withLock(async (state) => {
          const comp = state.components[component];
          if (!comp) {
            throw rollbackNotFound(component, targetName);
          }

          const ts = comp.targets[targetName];
          if (!ts || ts.history.length === 0) {
            throw rollbackNotFound(component, targetName);
          }

          restoredCacheKey = stateManager.rollback(ts);
        });

        if (!restoredCacheKey) {
          throw rollbackNotFound(component, targetName);
        }

        // Fetch restored files from cache
        const cached = await cacheStore.get(restoredCacheKey);
        if (!cached) {
          console.error(
            `Cache entry ${restoredCacheKey} not found. Use 'stitch state import' to restore from an export bundle.`,
          );
          process.exit(ExitCode.ERROR);
        }

        if (opts.dryRun) {
          console.log(`Would restore ${component} (${targetName}):`);
          for (const f of cached.files) {
            console.log(`  ${f.path}`);
          }
          return;
        }

        // Write restored files
        const outputDir = targetConfig.output;
        for (const file of cached.files) {
          const filePath = join(outputDir, file.path);
          const dir = dirname(filePath);
          if (!existsSync(dir)) {
            await mkdir(dir, { recursive: true });
          }
          await writeFile(filePath, file.content, "utf-8");
        }

        console.log(
          `Rolled back ${component} (${targetName}) — ${cached.files.length} file(s) restored`,
        );
        console.log("All artifacts unlocked — re-approve with 'stitch lock'");
      } catch (err) {
        console.error(err instanceof Error ? err.message : String(err));
        process.exit(1);
      }
    });
}
