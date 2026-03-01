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

const EXIT = {
  OK: ExitCode.SUCCESS,
  COMPILE: ExitCode.ERROR,
  SPEC: ExitCode.SPEC_ERROR,
  CONFIG: ExitCode.CONFIG_ERROR,
  INTERRUPTED: ExitCode.SIGINT,
} as const;

/** Exported action for lazy-loading from CLI entry point */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function compileAction(opts: any): Promise<void> {
  const target = opts.target ?? "react";
  if (!opts.target && !opts.json) {
    console.error(`Compiling for ${target} (use --target to change)`);
  }

  const concurrency = Number.parseInt(opts.concurrency, 10);
  if (Number.isNaN(concurrency) || concurrency < 1) {
    console.error(
      `error: --concurrency must be a positive integer, got '${opts.concurrency}'`,
    );
    process.exit(ExitCode.ERROR);
  }

  const timeout = Number.parseInt(opts.timeout, 10);
  if (Number.isNaN(timeout) || timeout < 1) {
    console.error(
      `error: --timeout must be a positive integer, got '${opts.timeout}'`,
    );
    process.exit(ExitCode.ERROR);
  }

  const request: CompileRequest = {
    target,
    component: opts.component,
    force: opts.force ?? false,
    dryRun: opts.dryRun ?? false,
    concurrency,
    timeout,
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

    // E2E test hook: deterministic mock AI when STITCH_TEST_AI=1
    if (process.env["STITCH_TEST_AI"] === "1") {
      const { MockAIService } = await import("../../ai/mock-service.js");
      engineOpts.aiService = new MockAIService();
    }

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
            console.error(`  [verbose] ${r.component}: ${r.status} (${ms})`);
            if (r.retries != null && r.retries > 0) {
              console.error(`  [verbose] ${r.component}: ${r.retries} retries`);
            }
          }
        }
      });
      engine.on("tokens:resolved", (event) => {
        if (event.type === "tokens:resolved" && !isCI()) {
          console.log(`  Resolved ${event.count} tokens`);
          if (verbose) {
            console.error(`  [verbose] token resolution: ${event.duration}ms`);
          }
        }
      });
    }

    // Track in-flight compile for graceful shutdown
    let compilePromise: Promise<CompileSummary> | null = null;

    // Track SIGINT count — second Ctrl+C force-kills (standard Unix 130)
    let sigintReceived = false;

    // Handle Ctrl+C — signal abort, wait for in-flight, release locks
    process.on("SIGINT", () => {
      if (sigintReceived) {
        // Second SIGINT → force-kill immediately
        process.exit(EXIT.INTERRUPTED);
      }
      sigintReceived = true;
      controller.abort();

      const cleanup = async () => {
        if (compilePromise) {
          // Wait up to 3s for in-flight operations to finish
          await Promise.race([
            compilePromise.catch(() => {}),
            new Promise((r) => setTimeout(r, 3000)),
          ]);
        }
        engine.releaseLocks();
      };

      cleanup().finally(() => process.exit(EXIT.INTERRUPTED));
    });

    compilePromise = engine.compile(request);
    const summary = await compilePromise;

    if (!opts.json) {
      console.log("");
      console.log(formatSummary(summary));

      if (summary.usage) {
        console.log(formatUsageSummary(summary.usage, summary.totals));
      }

      // Warn on unknown target or component filter with 0 results
      const totalCompiled =
        summary.totals.succeeded +
        summary.totals.failed +
        summary.totals.cached +
        summary.totals.locked +
        summary.totals.skipped;
      if (totalCompiled === 0) {
        if (opts.target && !config.targets[target]) {
          const available = Object.keys(config.targets).join(", ");
          console.error(
            `warning: target '${target}' not recognized. Available: ${available}`,
          );
        }
        if (opts.component) {
          console.error(`warning: component '${opts.component}' not found`);
        }
      }

      // Post-compile guidance on first successful compile
      if (summary.totals.succeeded > 0 && !request.dryRun) {
        printPostCompileHint(config, request.target ?? "react");
      }
    }

    process.exit(summary.totals.failed > 0 ? EXIT.COMPILE : EXIT.OK);
  } catch (err: unknown) {
    // Detect Anthropic SDK auth errors (status 401 or AuthenticationError)
    const isAuthError =
      err instanceof Error &&
      "status" in err &&
      (err as { status: number }).status === 401;
    if (isAuthError) {
      const authMsg =
        "error: ANTHROPIC_API_KEY not set. Get one at https://console.anthropic.com/settings/keys";
      console.error(
        opts.json
          ? JSON.stringify({ type: "error", message: authMsg })
          : authMsg,
      );
      process.exit(EXIT.CONFIG);
    }

    const message = err instanceof Error ? err.message : String(err);
    const errCode =
      err instanceof Error && "code" in err && typeof err.code === "string"
        ? err.code
        : undefined;
    const isConfigError = errCode === "S004";
    const isSpecError =
      !isConfigError && errCode !== undefined && errCode.startsWith("S");

    // Always stderr for fatal errors — keeps JSON stream clean
    console.error(
      opts.json ? JSON.stringify({ type: "error", message }) : message,
    );

    if (isConfigError) {
      process.exit(EXIT.CONFIG);
    }
    process.exit(isSpecError ? EXIT.SPEC : EXIT.CONFIG);
  }
}

export function registerCompileCommand(program: Command): void {
  program
    .command("compile")
    .description("Compile specs into code")
    .option("-t, --target <name>", "single target")
    .option("-c, --component <name>", "single component (enables streaming)")
    .option("-f, --force", "ignore cache + locks")
    .option(
      "-n, --dry-run",
      "skip file writes (AI generation still runs to compute diffs)",
    )
    .option("--concurrency <n>", "max parallel AI requests", "8")
    .option("-v, --verbose", "full component list even for large builds")
    .option("-j, --json", "NDJSON streaming events")
    .option("--no-validate", "skip post-generation typecheck")
    .option("--timeout <seconds>", "per-component AI timeout", "180")
    .action(compileAction);
}

function printPostCompileHint(config: StitchConfig, target: string): void {
  const tc = config.targets[target];
  if (!tc) return;

  const hasStorybook = tc.options?.storybook;
  if (hasStorybook) {
    // Use package root if set, otherwise derive from output path
    let packageDir: string;
    if (tc.package) {
      packageDir = tc.package.replace(config.rootDir + "/", "");
    } else {
      const outputParts = tc.output
        .replace(config.rootDir + "/", "")
        .replace(/\/+$/, "");
      packageDir = outputParts.split("/").slice(0, -1).join("/") || ".";
    }
    console.log("");
    console.log(
      `View in Storybook: cd ${packageDir} && bun install && bun storybook`,
    );
  }
}
