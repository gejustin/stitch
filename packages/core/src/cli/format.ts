/**
 * format.ts — CLI output formatting utilities.
 *
 * Thin layer: takes engine types, returns terminal-ready strings.
 * Uses picocolors for ANSI colors (respects NO_COLOR automatically).
 */

import pc from "picocolors";
import type {
  CompileResult,
  CompileSummary,
  ComponentStatus,
  EngineEvent,
  StatusResult,
  StitchError,
  TokenUsage,
  ValidationSummary,
} from "../types.js";

// ─── Status Icons ──────────────────────────────────────────────

const STATUS_ICONS: Record<ComponentStatus, string> = {
  succeeded: pc.green("\u2713"),
  failed: pc.red("\u2717"),
  cached: pc.blue("\u25CF"),
  locked: pc.yellow("\uD83D\uDD12"),
  skipped: pc.dim("\u25CB"),
};

export function statusIcon(status: ComponentStatus): string {
  return STATUS_ICONS[status];
}

// ─── Compile Result ────────────────────────────────────────────

export function formatCompileResult(result: CompileResult): string {
  const icon = statusIcon(result.status);
  const name = result.component;
  const target = pc.dim(`(${result.target})`);

  if (result.status === "failed" && result.error) {
    const err = result.error;
    return `  ${icon} ${name} ${target} \u2014 error[${err.code}]: ${err.message}`;
  }

  const duration =
    result.duration != null
      ? pc.dim(`${(result.duration / 1000).toFixed(1)}s`)
      : "";
  return `  ${icon} ${name} ${target} ${duration}`.trimEnd();
}

// ─── Compile Summary ───────────────────────────────────────────

export function formatSummary(summary: CompileSummary): string {
  const { totals, duration } = summary;
  const total =
    totals.succeeded +
    totals.failed +
    totals.cached +
    totals.locked +
    totals.skipped;
  const dur = (duration / 1000).toFixed(1);

  const parts: string[] = [];
  if (totals.succeeded > 0)
    parts.push(pc.green(`${totals.succeeded} succeeded`));
  if (totals.cached > 0) parts.push(pc.blue(`${totals.cached} cached`));
  if (totals.locked > 0) parts.push(pc.yellow(`${totals.locked} locked`));
  if (totals.skipped > 0) parts.push(pc.dim(`${totals.skipped} skipped`));
  if (totals.failed > 0) parts.push(pc.red(`${totals.failed} failed`));

  const breakdown = parts.length > 0 ? ` (${parts.join(", ")})` : "";
  return `Compiled ${total} components in ${dur}s${breakdown}`;
}

// ─── Status Table ──────────────────────────────────────────────

export function formatStatusTable(status: StatusResult): string {
  if (status.components.length === 0) {
    return pc.dim("No components found.");
  }

  const lines: string[] = [];
  const header = `${"Component".padEnd(20)} ${"Target".padEnd(10)} ${"Component".padEnd(12)} ${"Stories".padEnd(12)} ${"Spec Changed".padEnd(12)}`;
  lines.push(pc.bold(header));
  lines.push(pc.dim("\u2500".repeat(header.length)));

  for (const comp of status.components) {
    for (const t of comp.targets) {
      const compLock = t.artifacts.component.locked
        ? pc.yellow("\uD83D\uDD12 locked")
        : pc.dim("unlocked");
      const storiesLock = t.artifacts.stories.locked
        ? pc.yellow("\uD83D\uDD12 locked")
        : pc.dim("unlocked");
      const changed = t.specChanged ? pc.red("yes") : pc.dim("no");

      // Pad accounting for ANSI escape codes
      const compLockPad =
        compLock + " ".repeat(Math.max(0, 12 - stripAnsi(compLock).length));
      const storiesLockPad =
        storiesLock +
        " ".repeat(Math.max(0, 12 - stripAnsi(storiesLock).length));

      lines.push(
        `${comp.name.padEnd(20)} ${t.target.padEnd(10)} ${compLockPad} ${storiesLockPad} ${changed}`,
      );
    }
  }

  return lines.join("\n");
}

/** Strip ANSI escape codes for length calculation */
function stripAnsi(str: string): string {
  return str.replace(/\x1b\[[0-9;]*m/g, "");
}

// ─── Validation ────────────────────────────────────────────────

export function formatValidation(summary: ValidationSummary): string {
  const lines: string[] = [];

  // Error details first
  for (const err of summary.errors) {
    lines.push(formatStitchError(err));
  }
  for (const warn of summary.warnings) {
    lines.push(formatStitchError(warn));
  }

  if (lines.length > 0) {
    lines.push("");
  }

  const errCount = summary.errors.length;
  const warnCount = summary.warnings.length;
  const errStr = errCount === 1 ? "1 error" : `${errCount} errors`;
  const warnStr = warnCount === 1 ? "1 warning" : `${warnCount} warnings`;

  const statusLine = `Validated ${summary.specs.components} components, ${summary.specs.tokens} token files \u2014 ${errStr}, ${warnStr}`;
  lines.push(summary.valid ? pc.green(statusLine) : pc.red(statusLine));

  return lines.join("\n");
}

/** Format a StitchError inline (reuses the Cargo-style pattern from core/errors) */
function formatStitchError(error: StitchError): string {
  const label = error.severity === "warning" ? "warning" : "error";
  let line = `${label}[${error.code}]: ${error.message}`;
  if (error.sourcePath) {
    const loc = [error.sourcePath, error.line, error.column]
      .filter((v) => v != null)
      .join(":");
    line += ` (${loc})`;
  }
  if (error.suggestion) {
    line += ` = ${error.suggestion}`;
  }
  return error.severity === "warning" ? pc.yellow(line) : pc.red(line);
}

// ─── NDJSON Events ─────────────────────────────────────────────

export function formatEvent(event: EngineEvent): string {
  return JSON.stringify(event);
}

// ─── Environment Detection ─────────────────────────────────────

export function isCI(): boolean {
  return process.env["CI"] != null && process.env["CI"] !== "";
}

export function isTTY(): boolean {
  return process.stdout.isTTY === true;
}

export function isPiped(): boolean {
  return !isTTY() && !isCI();
}

// ─── Token Usage ───────────────────────────────────────────────

// Anthropic Claude Sonnet pricing (per 1M tokens)
const PRICE_INPUT_PER_M = 3;
const PRICE_OUTPUT_PER_M = 15;

function fmtTokens(n: number): string {
  return n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n);
}

/** Format AI token usage + estimated cost as a single summary line. */
export function formatUsageSummary(
  usage: TokenUsage,
  totals: { cached: number; succeeded: number; failed: number },
): string {
  const cost =
    (usage.inputTokens * PRICE_INPUT_PER_M +
      usage.outputTokens * PRICE_OUTPUT_PER_M) /
    1_000_000;
  const costStr = cost < 0.01 ? "<$0.01" : `$${cost.toFixed(2)}`;

  const cacheTotal = totals.cached + totals.succeeded;
  const cacheHits = totals.cached;

  return pc.dim(
    `Tokens: ${fmtTokens(usage.inputTokens)} in / ${fmtTokens(usage.outputTokens)} out | Cache: ${cacheHits}/${cacheTotal} hits | Est. cost: ${costStr}`,
  );
}
