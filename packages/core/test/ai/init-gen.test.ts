import { describe, expect, test } from "bun:test";
import { validateColorYaml } from "../../src/ai/init-gen";

// ─── validateColorYaml ─────────────────────────────────────────

describe("validateColorYaml", () => {
  const VALID_YAML = `colors:
  primitive:
    gray-50: "#FAFAFA"
    gray-900: "#171717"
    blue-500: "#3B82F6"
    blue-600: "#2563EB"
    red-500: "#EF4444"
    green-500: "#22C55E"
    amber-500: "#F59E0B"
    sky-500: "#0EA5E9"

  semantic:
    background: "{colors.primitive.gray-50}"
    foreground: "{colors.primitive.gray-900}"
    heading: "{colors.primitive.gray-900}"
    muted-foreground: "{colors.primitive.gray-50}"
    secondary-foreground: "{colors.primitive.gray-900}"
    primary: "{colors.primitive.blue-500}"
    primary-hover: "{colors.primitive.blue-600}"
    destructive: "{colors.primitive.red-500}"
    warning: "{colors.primitive.amber-500}"
    success: "{colors.primitive.green-500}"
    info: "{colors.primitive.sky-500}"
    surface: "{colors.primitive.gray-50}"
    surface-elevated: "{colors.primitive.gray-50}"
    surface-hover: "{colors.primitive.gray-50}"
    border: "{colors.primitive.gray-50}"
    border-subtle: "{colors.primitive.gray-50}"
`;

  test("returns YAML when all 16 semantic names present", () => {
    const result = validateColorYaml(VALID_YAML);
    expect(result).toBe(VALID_YAML);
  });

  test("returns null when semantic names missing", () => {
    const incomplete = `colors:
  primitive:
    gray-50: "#FAFAFA"
  semantic:
    background: "{colors.primitive.gray-50}"
    foreground: "{colors.primitive.gray-50}"
`;
    expect(validateColorYaml(incomplete)).toBeNull();
  });

  test("returns null for invalid YAML", () => {
    expect(validateColorYaml("{{not yaml")).toBeNull();
  });

  test("returns null when colors key missing", () => {
    expect(validateColorYaml("spacing:\n  xs: 4px")).toBeNull();
  });

  test("returns null when semantic key missing", () => {
    const noSemantic = `colors:
  primitive:
    gray-50: "#FAFAFA"
`;
    expect(validateColorYaml(noSemantic)).toBeNull();
  });
});
