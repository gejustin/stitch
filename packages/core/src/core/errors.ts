/**
 * errors.ts — Domain error factories + Cargo-style formatting.
 *
 * All errors flow through StitchDiagnostic. Factory functions ensure
 * consistent codes, severities, and actionable suggestions.
 */

import type { ErrorSeverity, StitchErrorCode } from "../types.js";

// ─── Core Class ────────────────────────────────────────────────

export class StitchDiagnostic extends Error {
  constructor(
    public code: StitchErrorCode,
    public severity: ErrorSeverity,
    message: string,
    public sourcePath?: string,
    public line?: number,
    public column?: number,
    public suggestion?: string,
  ) {
    super(message);
    this.name = "StitchDiagnostic";
  }
}

// ─── Factory Functions ─────────────────────────────────────────

export function schemaViolation(
  path: string,
  line: number,
  message: string,
  suggestion?: string,
): StitchDiagnostic {
  return new StitchDiagnostic(
    "S001",
    "fatal",
    message,
    path,
    line,
    undefined,
    suggestion,
  );
}

export function unknownTokenRef(
  path: string,
  line: number,
  ref: string,
  available: string[],
): StitchDiagnostic {
  const match = suggestMatch(ref, available);
  const suggestion = match ? `did you mean: ${match}?` : undefined;
  return new StitchDiagnostic(
    "S002",
    "component",
    `unknown token reference '${ref}'`,
    path,
    line,
    undefined,
    suggestion,
  );
}

export function circularRef(path: string, cycle: string[]): StitchDiagnostic {
  return new StitchDiagnostic(
    "S003",
    "fatal",
    `circular reference detected: ${cycle.join(" -> ")}`,
    path,
  );
}

export function configError(
  message: string,
  suggestion?: string,
): StitchDiagnostic {
  return new StitchDiagnostic(
    "S004",
    "fatal",
    message,
    undefined,
    undefined,
    undefined,
    suggestion,
  );
}

export function validationFailed(
  component: string,
  errors: string[],
): StitchDiagnostic {
  return new StitchDiagnostic(
    "V001",
    "component",
    `validation failed for ${component}: ${errors.join("; ")}`,
  );
}

export function aiTimeout(component: string): StitchDiagnostic {
  return new StitchDiagnostic(
    "A001",
    "component",
    `AI generation timed out for ${component}`,
  );
}

export function aiApiError(message: string): StitchDiagnostic {
  return new StitchDiagnostic("A002", "component", `AI API error: ${message}`);
}

export function aiRetryExhausted(
  component: string,
  attempts: number,
): StitchDiagnostic {
  return new StitchDiagnostic(
    "A003",
    "component",
    `AI generation failed for ${component} after ${attempts} attempts`,
  );
}

export function stateLockConflict(path: string): StitchDiagnostic {
  return new StitchDiagnostic(
    "X001",
    "fatal",
    `state file locked: ${path}`,
    path,
    undefined,
    undefined,
    "another stitch process may be running — wait or remove the lock file",
  );
}

export function stateCorrupted(path: string, reason: string): StitchDiagnostic {
  return new StitchDiagnostic(
    "X002",
    "fatal",
    `state corrupted at ${path}: ${reason}`,
    path,
    undefined,
    undefined,
    "delete .stitch/state.json and recompile",
  );
}

export function outputWriteFailed(
  path: string,
  reason: string,
): StitchDiagnostic {
  return new StitchDiagnostic(
    "X003",
    "target",
    `failed to write ${path}: ${reason}`,
    path,
  );
}

export function rollbackNotFound(
  component: string,
  target: string,
): StitchDiagnostic {
  return new StitchDiagnostic(
    "X004",
    "component",
    `no rollback history for ${component} (${target})`,
    undefined,
    undefined,
    undefined,
    "compile at least twice before rolling back, or use 'stitch state import'",
  );
}

export function exportCorrupted(
  path: string,
  reason: string,
): StitchDiagnostic {
  return new StitchDiagnostic(
    "X005",
    "fatal",
    `export bundle corrupted at ${path}: ${reason}`,
    path,
    undefined,
    undefined,
    "re-export from a working state",
  );
}

// ─── Formatting ────────────────────────────────────────────────

const SEVERITY_LABEL: Record<ErrorSeverity, string> = {
  fatal: "error",
  component: "error",
  target: "error",
  warning: "warning",
};

export function formatError(error: StitchDiagnostic): string {
  const label = SEVERITY_LABEL[error.severity];
  const lines: string[] = [];

  lines.push(`${label}[${error.code}]: ${error.message}`);

  if (error.sourcePath) {
    const loc = [error.sourcePath, error.line, error.column]
      .filter((v) => v != null)
      .join(":");
    lines.push(` \u250c\u2500 ${loc}`);
    lines.push(" \u2502");

    if (error.line != null) {
      const lineNum = String(error.line);
      lines.push(` ${lineNum} \u2502`);
      lines.push(" \u2502");
    }
  }

  if (error.suggestion) {
    lines.push(` = ${error.suggestion}`);
  }

  return lines.join("\n");
}

// ─── Fuzzy Matching ────────────────────────────────────────────

/**
 * Levenshtein distance between two strings.
 * Standard dynamic-programming approach — O(n*m).
 */
function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;

  // Optimization: early exits
  if (m === 0) return n;
  if (n === 0) return m;

  // Single-row DP
  const row: number[] = Array.from({ length: n + 1 }, (_, i) => i);

  for (let i = 1; i <= m; i++) {
    let prev = i;
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      const val = Math.min(
        (row[j] ?? 0) + 1, // deletion
        prev + 1, // insertion
        (row[j - 1] ?? 0) + cost, // substitution
      );
      row[j - 1] = prev;
      prev = val;
    }
    row[n] = prev;
  }

  return row[n] ?? 0;
}

/**
 * Find closest match from candidates. Returns match if Levenshtein distance <= 3.
 */
export function suggestMatch(
  input: string,
  candidates: string[],
): string | undefined {
  if (candidates.length === 0) return undefined;

  let bestMatch: string | undefined;
  let bestDist = Number.POSITIVE_INFINITY;

  for (const candidate of candidates) {
    const dist = levenshtein(input, candidate);
    if (dist < bestDist) {
      bestDist = dist;
      bestMatch = candidate;
    }
  }

  return bestDist <= 3 ? bestMatch : undefined;
}
