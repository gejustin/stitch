import { describe, expect, test } from "bun:test";
import {
  formatCompileResult,
  formatEvent,
  formatStatusTable,
  formatSummary,
  formatValidation,
  isCI,
  isPiped,
  isTTY,
  statusIcon,
} from "../../src/cli/format";
import type {
  CompileResult,
  CompileSummary,
  EngineEvent,
  StatusResult,
  StitchError,
  ValidationSummary,
} from "../../src/types";

// ─── statusIcon ────────────────────────────────────────────────

describe("statusIcon", () => {
  test("each status maps to correct icon", () => {
    expect(statusIcon("succeeded")).toContain("\u2713");
    expect(statusIcon("failed")).toContain("\u2717");
    expect(statusIcon("cached")).toContain("\u25CF");
    expect(statusIcon("locked")).toContain("\uD83D\uDD12");
    expect(statusIcon("skipped")).toContain("\u25CB");
  });

  test("colors applied via picocolors", () => {
    // picocolors wraps with ANSI escape sequences when NO_COLOR is unset
    // We check the icon is present regardless of color wrapping
    const succeeded = statusIcon("succeeded");
    const failed = statusIcon("failed");
    const cached = statusIcon("cached");
    expect(succeeded).not.toBe(failed);
    expect(failed).not.toBe(cached);
  });
});

// ─── formatCompileResult ───────────────────────────────────────

describe("formatCompileResult", () => {
  test("succeeded result with duration", () => {
    const result: CompileResult = {
      component: "Button",
      target: "react",
      status: "succeeded",
      duration: 1200,
    };
    const output = formatCompileResult(result);
    expect(output).toContain("\u2713");
    expect(output).toContain("Button");
    expect(output).toContain("react");
    expect(output).toContain("1.2s");
  });

  test("failed result with error", () => {
    const error: StitchError = {
      code: "V001",
      severity: "component",
      message: "TypeScript validation failed",
    };
    const result: CompileResult = {
      component: "Card",
      target: "react",
      status: "failed",
      error,
    };
    const output = formatCompileResult(result);
    expect(output).toContain("\u2717");
    expect(output).toContain("Card");
    expect(output).toContain("V001");
    expect(output).toContain("TypeScript validation failed");
  });

  test("cached result", () => {
    const result: CompileResult = {
      component: "Badge",
      target: "react",
      status: "cached",
    };
    const output = formatCompileResult(result);
    expect(output).toContain("\u25CF");
    expect(output).toContain("Badge");
    expect(output).toContain("react");
  });
});

// ─── formatSummary ─────────────────────────────────────────────

describe("formatSummary", () => {
  test("all succeeded", () => {
    const summary: CompileSummary = {
      results: [],
      duration: 3400,
      totals: { succeeded: 5, failed: 0, cached: 0, locked: 0, skipped: 0 },
    };
    const output = formatSummary(summary);
    expect(output).toContain("5");
    expect(output).toContain("3.4s");
    expect(output).toContain("succeeded");
  });

  test("mixed results (succeeded + cached + failed)", () => {
    const summary: CompileSummary = {
      results: [],
      duration: 4200,
      totals: { succeeded: 3, failed: 1, cached: 1, locked: 0, skipped: 0 },
    };
    const output = formatSummary(summary);
    expect(output).toContain("5");
    expect(output).toContain("3 succeeded");
    expect(output).toContain("1 cached");
    expect(output).toContain("1 failed");
  });

  test("zero components", () => {
    const summary: CompileSummary = {
      results: [],
      duration: 100,
      totals: { succeeded: 0, failed: 0, cached: 0, locked: 0, skipped: 0 },
    };
    const output = formatSummary(summary);
    expect(output).toContain("0");
  });
});

// ─── formatStatusTable ─────────────────────────────────────────

describe("formatStatusTable", () => {
  test("multiple components with different states", () => {
    const status: StatusResult = {
      components: [
        {
          name: "Button",
          targets: [
            {
              target: "react",
              artifacts: {
                component: { locked: true },
                stories: { locked: true },
              },
              cached: true,
              specChanged: false,
            },
          ],
        },
        {
          name: "Card",
          targets: [
            {
              target: "react",
              artifacts: {
                component: { locked: false },
                stories: { locked: false },
              },
              cached: false,
              specChanged: true,
              compiledAt: "2025-01-15T10:00:00Z",
            },
          ],
        },
      ],
    };
    const output = formatStatusTable(status);
    expect(output).toContain("Button");
    expect(output).toContain("Card");
    expect(output).toContain("react");
    expect(output).toContain("locked");
    expect(output).toContain("unlocked");
  });

  test("per-artifact lock display", () => {
    const status: StatusResult = {
      components: [
        {
          name: "Input",
          targets: [
            {
              target: "react",
              artifacts: {
                component: { locked: true },
                stories: { locked: false },
              },
              cached: true,
              specChanged: false,
            },
          ],
        },
      ],
    };
    const output = formatStatusTable(status);
    expect(output).toContain("locked");
    expect(output).toContain("unlocked");
  });

  test("empty status", () => {
    const status: StatusResult = { components: [] };
    const output = formatStatusTable(status);
    expect(output).toContain("No components");
  });
});

// ─── formatValidation ──────────────────────────────────────────

describe("formatValidation", () => {
  test("valid specs - no errors", () => {
    const summary: ValidationSummary = {
      valid: true,
      errors: [],
      warnings: [],
      specs: { tokens: 6, components: 3 },
    };
    const output = formatValidation(summary);
    expect(output).toContain("3 components");
    expect(output).toContain("6 token");
    expect(output).toContain("0 errors");
  });

  test("invalid specs - errors listed", () => {
    const error: StitchError = {
      code: "S001",
      severity: "fatal",
      message: "missing name field",
      sourcePath: "button.yaml",
      line: 3,
    };
    const warning: StitchError = {
      code: "V003",
      severity: "warning",
      message: "variant might be missing",
    };
    const summary: ValidationSummary = {
      valid: false,
      errors: [error],
      warnings: [warning],
      specs: { tokens: 4, components: 2 },
    };
    const output = formatValidation(summary);
    expect(output).toContain("1 error");
    expect(output).toContain("1 warning");
    expect(output).toContain("S001");
    expect(output).toContain("missing name field");
  });
});

// ─── formatEvent ───────────────────────────────────────────────

describe("formatEvent", () => {
  test("NDJSON format — valid JSON per line", () => {
    const event: EngineEvent = {
      type: "build:start",
      components: 5,
      targets: ["react"],
    };
    const output = formatEvent(event);
    const parsed = JSON.parse(output);
    expect(parsed.type).toBe("build:start");
    expect(parsed.components).toBe(5);
    expect(parsed.targets).toEqual(["react"]);
  });

  test("no trailing newline in JSON output", () => {
    const event: EngineEvent = {
      type: "tokens:resolved",
      count: 10,
      duration: 50,
    };
    const output = formatEvent(event);
    expect(output.endsWith("\n")).toBe(false);
    expect(() => JSON.parse(output)).not.toThrow();
  });
});

// ─── environment detection ─────────────────────────────────────

describe("environment detection", () => {
  test("isCI, isTTY, isPiped return booleans", () => {
    expect(typeof isCI()).toBe("boolean");
    expect(typeof isTTY()).toBe("boolean");
    expect(typeof isPiped()).toBe("boolean");
  });
});
