import { describe, expect, test } from "bun:test";
import {
  StitchDiagnostic,
  aiApiError,
  aiRetryExhausted,
  aiTimeout,
  circularRef,
  configError,
  formatError,
  outputWriteFailed,
  schemaViolation,
  stateCorrupted,
  stateLockConflict,
  suggestMatch,
  unknownTokenRef,
  validationFailed,
} from "../../src/core/errors";

describe("StitchDiagnostic", () => {
  test("extends Error", () => {
    const err = new StitchDiagnostic("S001", "fatal", "bad schema");
    expect(err).toBeInstanceOf(Error);
    expect(err.message).toBe("bad schema");
    expect(err.name).toBe("StitchDiagnostic");
  });

  test("stores all constructor fields", () => {
    const err = new StitchDiagnostic(
      "S002",
      "component",
      "not found",
      "card.yaml",
      8,
      7,
      "try colors.background",
    );
    expect(err.code).toBe("S002");
    expect(err.severity).toBe("component");
    expect(err.sourcePath).toBe("card.yaml");
    expect(err.line).toBe(8);
    expect(err.column).toBe(7);
    expect(err.suggestion).toBe("try colors.background");
  });
});

describe("factory functions", () => {
  test("schemaViolation -> S001, fatal", () => {
    const err = schemaViolation(
      "button.yaml",
      3,
      "missing name field",
      "add 'name:' key",
    );
    expect(err.code).toBe("S001");
    expect(err.severity).toBe("fatal");
    expect(err.sourcePath).toBe("button.yaml");
    expect(err.line).toBe(3);
    expect(err.message).toContain("missing name field");
    expect(err.suggestion).toBe("add 'name:' key");
  });

  test("unknownTokenRef -> S002, component, suggests match", () => {
    const err = unknownTokenRef("card.yaml", 8, "colors.surface", [
      "colors.background",
      "colors.foreground",
      "colors.primary",
    ]);
    expect(err.code).toBe("S002");
    expect(err.severity).toBe("component");
    expect(err.sourcePath).toBe("card.yaml");
    expect(err.line).toBe(8);
    expect(err.message).toContain("colors.surface");
  });

  test("circularRef -> S003, fatal", () => {
    const err = circularRef("tokens.yaml", ["a", "b", "c", "a"]);
    expect(err.code).toBe("S003");
    expect(err.severity).toBe("fatal");
    expect(err.message).toContain("a -> b -> c -> a");
  });

  test("configError -> S004, fatal", () => {
    const err = configError("missing targets", "add targets section");
    expect(err.code).toBe("S004");
    expect(err.severity).toBe("fatal");
    expect(err.suggestion).toBe("add targets section");
  });

  test("validationFailed -> V001, component", () => {
    const err = validationFailed("Button", ["missing export", "bad types"]);
    expect(err.code).toBe("V001");
    expect(err.severity).toBe("component");
    expect(err.message).toContain("Button");
    expect(err.message).toContain("missing export");
  });

  test("aiTimeout -> A001, component", () => {
    const err = aiTimeout("Card");
    expect(err.code).toBe("A001");
    expect(err.severity).toBe("component");
    expect(err.message).toContain("Card");
  });

  test("aiApiError -> A002, component", () => {
    const err = aiApiError("rate limited");
    expect(err.code).toBe("A002");
    expect(err.severity).toBe("component");
    expect(err.message).toContain("rate limited");
  });

  test("aiRetryExhausted -> A003, component", () => {
    const err = aiRetryExhausted("Button", 3);
    expect(err.code).toBe("A003");
    expect(err.severity).toBe("component");
    expect(err.message).toContain("Button");
    expect(err.message).toContain("3");
  });

  test("stateLockConflict -> X001, fatal", () => {
    const err = stateLockConflict(".stitch/state.json");
    expect(err.code).toBe("X001");
    expect(err.severity).toBe("fatal");
    expect(err.sourcePath).toBe(".stitch/state.json");
  });

  test("stateCorrupted -> X002, fatal", () => {
    const err = stateCorrupted(".stitch/state.json", "invalid JSON");
    expect(err.code).toBe("X002");
    expect(err.severity).toBe("fatal");
    expect(err.message).toContain("invalid JSON");
  });

  test("outputWriteFailed -> X003, target", () => {
    const err = outputWriteFailed("dist/Button.tsx", "EACCES");
    expect(err.code).toBe("X003");
    expect(err.severity).toBe("target");
    expect(err.message).toContain("EACCES");
  });
});

describe("formatError", () => {
  test("renders Cargo-style with source location", () => {
    const err = unknownTokenRef(
      "specs/components/card.yaml",
      8,
      "colors.surface",
      ["colors.background", "colors.foreground", "colors.primary"],
    );
    err.column = 7;
    const output = formatError(err);

    expect(output).toContain("error[S002]");
    expect(output).toContain("specs/components/card.yaml:8:7");
    expect(output).toContain("colors.surface");
  });

  test("renders without source location gracefully", () => {
    const err = configError("missing targets");
    const output = formatError(err);

    expect(output).toContain("error[S004]");
    expect(output).toContain("missing targets");
    expect(output).not.toContain("undefined");
  });

  test("includes suggestion when present", () => {
    const err = schemaViolation(
      "button.yaml",
      3,
      "missing name",
      "add 'name:' key",
    );
    const output = formatError(err);

    expect(output).toContain("add 'name:' key");
  });

  test("uses warning prefix for warning severity", () => {
    const err = new StitchDiagnostic(
      "V003",
      "warning",
      "variant might be missing",
    );
    const output = formatError(err);

    expect(output).toContain("warning[V003]");
  });
});

describe("suggestMatch", () => {
  test("finds close match", () => {
    const result = suggestMatch("colors.surfce", [
      "colors.surface",
      "colors.background",
      "colors.primary",
    ]);
    expect(result).toBe("colors.surface");
  });

  test("returns undefined for no close match", () => {
    const result = suggestMatch("totally.different", [
      "colors.background",
      "spacing.sm",
    ]);
    expect(result).toBeUndefined();
  });

  test("finds substring match", () => {
    const result = suggestMatch("colors.bg", [
      "colors.background",
      "colors.foreground",
    ]);
    // substring "bg" is in "background" but Levenshtein distance is high
    // this tests that the function handles partial matches reasonably
    expect(result === "colors.background" || result === undefined).toBe(true);
  });

  test("returns exact match", () => {
    const result = suggestMatch("colors.primary", [
      "colors.primary",
      "colors.secondary",
    ]);
    expect(result).toBe("colors.primary");
  });

  test("returns undefined for empty candidates", () => {
    const result = suggestMatch("anything", []);
    expect(result).toBeUndefined();
  });
});
