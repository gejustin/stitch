/**
 * compile.ts — Compile command.
 *
 * Parses args, creates engine, subscribes to events, formats output.
 */

import type { Command } from "commander";
import { loadConfig } from "../../core/config.js";
import { StitchEngine, type EngineOptions } from "../../core/engine.js";
import type {
  CompileRequest,
  CompileSummary,
  StitchConfig,
} from "../../types.js";
import { ExitCode } from "../exit-codes.js";
import {
  formatCompileResult,
  formatEvent,
  formatSummary,
  formatUsageSummary,
  isCI,
} from "../format.js";

export function registerCompileCommand(program: Command): void {
  program
    .command("compile")
    .description("Compile specs into code")
    .option("-t, --target <name>", "single target")
    .option("-c, --component <name>", "single component (enables streaming)")
    .option("-f, --force", "ignore cache + locks")
    .option("-n, --dry-run", "show what would change")
    .option("--concurrency <n>", "max parallel AI requests", "8")
    .option("-v, --verbose", "full component list even for large builds")
    .option("-j, --json", "NDJSON streaming events")
    .option("--no-validate", "skip post-generation typecheck")
    .option("--timeout <seconds>", "per-component AI timeout", "180")
    .action(async (opts) => {
      const target = opts.target ?? "react";
      if (!opts.target && !opts.json) {
        console.error(`Compiling for ${target} (use --target to change)`);
      }

      const request: CompileRequest = {
        target,
        component: opts.component,
        force: opts.force ?? false,
        dryRun: opts.dryRun ?? false,
        concurrency: Number.parseInt(opts.concurrency, 10),
        timeout: Number.parseInt(opts.timeout, 10),
        noValidate: !opts.validate,
      };

      try {
        const config = await loadConfig(process.cwd());
        // Wire AbortController through engine for graceful shutdown
        const controller = new AbortController();
        const engineOpts: EngineOptions = { signal: controller.signal };
        if (request.concurrency !== undefined)
          engineOpts.concurrency = request.concurrency;
        if (request.force !== undefined) engineOpts.force = request.force;
        if (request.dryRun !== undefined) engineOpts.dryRun = request.dryRun;
        if (request.timeout !== undefined) engineOpts.timeout = request.timeout;
        const engine = new StitchEngine(config, engineOpts);

        // Subscribe to events
        const verbose = opts.verbose ?? false;
        if (opts.json) {
          engine.on("*", (event) => console.log(formatEvent(event)));
        } else {
          // Progress tracking
          let totalComponents = 0;
          let startedCount = 0;

          engine.on("build:start", (event) => {
            if (event.type === "build:start") {
              totalComponents = event.components;
            }
          });

          engine.on("component:start", (event) => {
            if (event.type === "component:start") {
              startedCount++;
              console.error(
                `  [${startedCount}/${totalComponents}] Generating ${event.component}…`,
              );
            }
          });

          engine.on("component:done", (event) => {
            if (event.type === "component:done") {
              const line = formatCompileResult(event.result);
              if (event.result.status === "failed") {
                console.error(line);
              } else {
                console.log(line);
              }
              if (verbose) {
                const r = event.result;
                const ms = r.duration != null ? `${r.duration}ms` : "?";
                console.error(
                  `  [verbose] ${r.component}: ${r.status} (${ms})`,
                );
                if (r.retries != null && r.retries > 0) {
                  console.error(
                    `  [verbose] ${r.component}: ${r.retries} retries`,
                  );
                }
              }
            }
          });
          engine.on("tokens:resolved", (event) => {
            if (event.type === "tokens:resolved" && !isCI()) {
              console.log(`  Resolved ${event.count} tokens`);
              if (verbose) {
                console.error(
                  `  [verbose] token resolution: ${event.duration}ms`,
                );
              }
            }
          });
        }

        // Track in-flight compile for graceful shutdown
        let compilePromise: Promise<CompileSummary> | null = null;

        // Handle Ctrl+C — signal abort, wait for in-flight, release locks
        process.on("SIGINT", () => {
          controller.abort();

          const cleanup = async () => {
            if (compilePromise) {
              // Wait up to 3s for in-flight operations to finish
              await Promise.race([
                compilePromise.catch(() => {}),
                new Promise((r) => setTimeout(r, 3000)),
              ]);
            }
            engine.stateManager.forceReleaseLock();
          };

          cleanup().finally(() => process.exit(ExitCode.SIGINT));
        });

        compilePromise = engine.compile(request);
        const summary = await compilePromise;

        if (!opts.json) {
          console.log("");
          console.log(formatSummary(summary));

          if (summary.usage) {
            console.log(formatUsageSummary(summary.usage, summary.totals));
          }

          // Post-compile guidance on first successful compile
          if (summary.totals.succeeded > 0 && !request.dryRun) {
            printPostCompileHint(config, request.target ?? "react");
          }
        }

        process.exit(
          summary.totals.failed > 0 ? ExitCode.ERROR : ExitCode.SUCCESS,
        );
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err);
        const isSpecError =
          err instanceof Error &&
          "code" in err &&
          typeof err.code === "string" &&
          err.code.startsWith("S");

        // Always stderr for fatal errors — keeps JSON stream clean
        console.error(
          opts.json ? JSON.stringify({ type: "error", message }) : message,
        );

        process.exit(isSpecError ? ExitCode.SPEC_ERROR : ExitCode.CONFIG_ERROR);
      }
    });
}

function printPostCompileHint(config: StitchConfig, target: string): void {
  const tc = config.targets[target];
  if (!tc) return;

  const hasStorybook = tc.options?.storybook;
  if (hasStorybook) {
    // Derive dist root from output path (e.g., dist/react/ → dist/)
    const outputParts = tc.output
      .replace(config.rootDir + "/", "")
      .replace(/\/+$/, "");
    const distRoot = outputParts.split("/").slice(0, -1).join("/") || ".";
    console.log("");
    console.log(
      `View in Storybook: cd ${distRoot} && bun install && bun storybook`,
    );
  }
}
