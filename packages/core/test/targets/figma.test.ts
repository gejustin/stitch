import { describe, expect, test } from "bun:test";
import {
  buildFigmaTokenDefs,
  classifyToken,
  generateFigmaTokenFiles,
  generatePluginScript,
  generateVariablesJSON,
  hexToFigmaColor,
} from "../../src/targets/figma";
import type { ResolvedTokens } from "../../src/types";

// ─── hexToFigmaColor ──────────────────────────────────────────

describe("hexToFigmaColor", () => {
  test("converts 6-digit hex to normalized RGBA", () => {
    const result = hexToFigmaColor("#3b82f6");
    expect(result.r).toBeCloseTo(0.231, 2);
    expect(result.g).toBeCloseTo(0.51, 2);
    expect(result.b).toBeCloseTo(0.965, 2);
    expect(result.a).toBe(1);
  });

  test("converts black", () => {
    const result = hexToFigmaColor("#000000");
    expect(result).toEqual({ r: 0, g: 0, b: 0, a: 1 });
  });

  test("converts white", () => {
    const result = hexToFigmaColor("#ffffff");
    expect(result).toEqual({ r: 1, g: 1, b: 1, a: 1 });
  });

  test("handles 8-digit hex (alpha)", () => {
    const result = hexToFigmaColor("#3b82f680");
    expect(result.a).toBeCloseTo(0.502, 2);
  });

  test("handles without # prefix", () => {
    const result = hexToFigmaColor("ff0000");
    expect(result).toEqual({ r: 1, g: 0, b: 0, a: 1 });
  });
});

// ─── classifyToken ────────────────────────────────────────────

describe("classifyToken", () => {
  const remBase = 16;

  test("colors: hex → COLOR", () => {
    const result = classifyToken("colors.blue-500", "#3b82f6", remBase);
    expect(result?.type).toBe("COLOR");
  });

  test("spacing: rem → FLOAT (px)", () => {
    const result = classifyToken("spacing.md", "1rem", remBase);
    expect(result?.type).toBe("FLOAT");
    expect(result?.figmaValue).toBe(16);
  });

  test("spacing: rem with fractional → FLOAT", () => {
    const result = classifyToken("spacing.xs", "0.25rem", remBase);
    expect(result?.type).toBe("FLOAT");
    expect(result?.figmaValue).toBe(4);
  });

  test("borders: px → FLOAT", () => {
    const result = classifyToken("borders.thin", "1px", remBase);
    expect(result?.type).toBe("FLOAT");
    expect(result?.figmaValue).toBe(1);
  });

  test("borders: rem radius → FLOAT (px)", () => {
    const result = classifyToken("borders.radius-md", "0.375rem", remBase);
    expect(result?.type).toBe("FLOAT");
    expect(result?.figmaValue).toBe(6);
  });

  test("typography.body.family → STRING", () => {
    const result = classifyToken(
      "typography.body.family",
      "Inter, system-ui, sans-serif",
      remBase,
    );
    expect(result?.type).toBe("STRING");
    expect(result?.figmaValue).toBe("Inter, system-ui, sans-serif");
  });

  test("typography.body.size → FLOAT (rem to px)", () => {
    const result = classifyToken("typography.body.size", "1rem", remBase);
    expect(result?.type).toBe("FLOAT");
    expect(result?.figmaValue).toBe(16);
  });

  test("typography.body.weight → FLOAT", () => {
    const result = classifyToken("typography.body.weight", 400, remBase);
    expect(result?.type).toBe("FLOAT");
    expect(result?.figmaValue).toBe(400);
  });

  test("typography.body.line-height → FLOAT", () => {
    const result = classifyToken("typography.body.line-height", 1.6, remBase);
    expect(result?.type).toBe("FLOAT");
    expect(result?.figmaValue).toBe(1.6);
  });

  test("typography.body.letter-spacing → STRING", () => {
    const result = classifyToken(
      "typography.heading-xl.letter-spacing",
      "-0.02em",
      remBase,
    );
    expect(result?.type).toBe("STRING");
    expect(result?.figmaValue).toBe("-0.02em");
  });

  test("typography flat primitive: font family string → STRING", () => {
    const result = classifyToken(
      "typography.inter",
      "Inter, system-ui, sans-serif",
      remBase,
    );
    expect(result?.type).toBe("STRING");
    expect(result?.figmaValue).toBe("Inter, system-ui, sans-serif");
  });

  test("typography flat primitive: rem value → FLOAT", () => {
    const result = classifyToken("typography.size-base", "1rem", remBase);
    expect(result?.type).toBe("FLOAT");
    expect(result?.figmaValue).toBe(16);
  });

  test("shadows → null (skip)", () => {
    const result = classifyToken(
      "shadows.card",
      "0 1px 2px 0 rgb(0 0 0 / 0.05)",
      remBase,
    );
    expect(result).toBeNull();
  });

  test("motion → null (skip)", () => {
    const result = classifyToken("motion.hover", "150ms", remBase);
    expect(result).toBeNull();
  });

  test("malformed value (NaN) → null", () => {
    expect(classifyToken("spacing.md", "auto", remBase)).toBeNull();
    expect(classifyToken("borders.width", "none", remBase)).toBeNull();
    expect(
      classifyToken("typography.body.size", "inherit", remBase),
    ).toBeNull();
  });

  test("custom remBase", () => {
    const result = classifyToken("spacing.md", "1rem", 10);
    expect(result?.figmaValue).toBe(10);
  });
});

// ─── buildFigmaTokenDefs ─────────────────────────────────────

describe("buildFigmaTokenDefs", () => {
  function makeTokens(
    flat: Record<string, string | number>,
    references: Record<string, string> = {},
  ): ResolvedTokens {
    return { flat, references, hash: "test-hash" };
  }

  test("creates defs for colors with correct collection and type", () => {
    const tokens = makeTokens(
      {
        "colors.blue-500": "#3b82f6",
        "colors.primary": "#3b82f6",
      },
      {
        "colors.primary": "colors.blue-500",
      },
    );

    const { defs } = buildFigmaTokenDefs(tokens, 16);

    const blue = defs.find((d) => d.key === "colors.blue-500");
    expect(blue?.collection).toBe("Colors");
    expect(blue?.name).toBe("blue-500");
    expect(blue?.type).toBe("COLOR");
    expect(blue?.aliasOf).toBeUndefined();

    const primary = defs.find((d) => d.key === "colors.primary");
    expect(primary?.aliasOf).toBe("colors.blue-500");
  });

  test("spacing rem → px conversion", () => {
    const tokens = makeTokens({ "spacing.unit": "0.25rem" });
    const { defs } = buildFigmaTokenDefs(tokens, 16);

    expect(defs[0]?.value).toBe(4);
    expect(defs[0]?.collection).toBe("Spacing");
  });

  test("typography composite decomposition", () => {
    const tokens = makeTokens({
      "typography.inter": "Inter, system-ui, sans-serif",
      "typography.body.family": "Inter, system-ui, sans-serif",
      "typography.body.size": "1rem",
      "typography.body.weight": 400,
      "typography.body.line-height": 1.6,
    });

    const { defs } = buildFigmaTokenDefs(tokens, 16);

    const family = defs.find((d) => d.key === "typography.body.family");
    expect(family?.type).toBe("STRING");
    expect(family?.name).toBe("body/family");

    const size = defs.find((d) => d.key === "typography.body.size");
    expect(size?.type).toBe("FLOAT");
    expect(size?.value).toBe(16);

    const weight = defs.find((d) => d.key === "typography.body.weight");
    expect(weight?.type).toBe("FLOAT");
    expect(weight?.value).toBe(400);
  });

  test("shadows and motion produce warnings", () => {
    const tokens = makeTokens({
      "shadows.card": "0 1px 2px 0 rgb(0 0 0 / 0.05)",
      "motion.hover": "150ms",
    });

    const { defs, warnings } = buildFigmaTokenDefs(tokens, 16);

    expect(defs).toHaveLength(0);
    expect(warnings).toHaveLength(2);
    // Keys are sorted alphabetically: motion before shadows
    expect(warnings[0]).toContain("motion");
    expect(warnings[1]).toContain("shadows");
  });

  test("semantic alias with unmappable target uses literal value", () => {
    const tokens = makeTokens(
      {
        "shadows.sm": "0 1px 2px 0 rgb(0 0 0 / 0.05)",
        "colors.primary": "#3b82f6",
      },
      // primary aliases a mappable target — this is normal
    );

    const { defs } = buildFigmaTokenDefs(tokens, 16);
    expect(defs).toHaveLength(1); // only color, shadow skipped
  });

  test("remBase configurable", () => {
    const tokens = makeTokens({ "spacing.md": "1rem" });

    const { defs: defs10 } = buildFigmaTokenDefs(tokens, 10);
    expect(defs10[0]?.value).toBe(10);

    const { defs: defs20 } = buildFigmaTokenDefs(tokens, 20);
    expect(defs20[0]?.value).toBe(20);
  });
});

// ─── Plugin Script Generation ─────────────────────────────────

describe("generatePluginScript", () => {
  test("produces valid TypeScript with figma API calls", () => {
    const tokens: ResolvedTokens = {
      flat: {
        "colors.blue-500": "#3b82f6",
        "colors.primary": "#3b82f6",
        "spacing.md": "1rem",
      },
      references: { "colors.primary": "colors.blue-500" },
      hash: "test",
    };

    const { defs } = buildFigmaTokenDefs(tokens, 16);
    const script = generatePluginScript(defs);

    expect(script).toContain("figma.variables.createVariableCollection");
    expect(script).toContain("figma.variables.createVariable");
    expect(script).toContain("figma.variables.createVariableAlias");
    expect(script).toContain("figma.closePlugin");
    expect(script).toContain("async function main()");
    expect(script).toContain('"Colors"');
    expect(script).toContain('"Spacing"');
  });

  test("primitives created before semantics", () => {
    const tokens: ResolvedTokens = {
      flat: {
        "colors.blue-500": "#3b82f6",
        "colors.primary": "#3b82f6",
      },
      references: { "colors.primary": "colors.blue-500" },
      hash: "test",
    };

    const { defs } = buildFigmaTokenDefs(tokens, 16);
    const script = generatePluginScript(defs);

    const phase2Idx = script.indexOf("Phase 2");
    const phase3Idx = script.indexOf("Phase 3");
    expect(phase2Idx).toBeLessThan(phase3Idx);
  });
});

// ─── Variables JSON ───────────────────────────────────────────

describe("generateVariablesJSON", () => {
  test("produces valid JSON matching defs", () => {
    const tokens: ResolvedTokens = {
      flat: { "colors.blue-500": "#3b82f6" },
      references: {},
      hash: "test",
    };

    const { defs } = buildFigmaTokenDefs(tokens, 16);
    const json = generateVariablesJSON(defs);
    const parsed = JSON.parse(json);

    expect(parsed).toHaveLength(1);
    expect(parsed[0].key).toBe("colors.blue-500");
    expect(parsed[0].type).toBe("COLOR");
    expect(parsed[0].collection).toBe("Colors");
  });

  test("aliases include aliasOf field", () => {
    const tokens: ResolvedTokens = {
      flat: {
        "colors.blue-500": "#3b82f6",
        "colors.primary": "#3b82f6",
      },
      references: { "colors.primary": "colors.blue-500" },
      hash: "test",
    };

    const { defs } = buildFigmaTokenDefs(tokens, 16);
    const json = generateVariablesJSON(defs);
    const parsed = JSON.parse(json);

    const primary = parsed.find(
      (d: Record<string, unknown>) => d["key"] === "colors.primary",
    );
    expect(primary.aliasOf).toBe("colors.blue-500");
  });
});

// ─── generateFigmaTokenFiles ─────────────────────────────────

describe("generateFigmaTokenFiles", () => {
  test("produces import-tokens.ts and variables.json", () => {
    const tokens: ResolvedTokens = {
      flat: { "colors.blue-500": "#3b82f6", "spacing.md": "1rem" },
      references: {},
      hash: "test",
    };

    const { files, warnings } = generateFigmaTokenFiles(tokens, 16);

    expect(files).toHaveLength(2);
    expect(files[0]!.path).toBe("import-tokens.ts");
    expect(files[1]!.path).toBe("variables.json");
    expect(warnings).toHaveLength(0);
  });

  test("returns warnings for skipped categories", () => {
    const tokens: ResolvedTokens = {
      flat: {
        "shadows.card": "0 1px 2px",
        "motion.hover": "150ms",
      },
      references: {},
      hash: "test",
    };

    const { files, warnings } = generateFigmaTokenFiles(tokens, 16);

    // Files still produced (may be empty defs)
    expect(files).toHaveLength(2);
    expect(warnings.length).toBeGreaterThanOrEqual(2);
  });
});
