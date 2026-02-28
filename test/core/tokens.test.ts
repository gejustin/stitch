import { describe, expect, test } from "bun:test";
import { resolve } from "node:path";
import { parseTokenFiles } from "../../src/core/parser";
import {
  generateCSS,
  generateTailwindTheme,
  resolveTokens,
} from "../../src/core/tokens";
import type { TokenFile } from "../../src/types";

const FIXTURES = resolve(import.meta.dir, "../fixtures/specs");
const TOKENS_DIR = resolve(FIXTURES, "tokens");
const INVALID_DIR = resolve(import.meta.dir, "../fixtures/invalid");

// ─── resolveTokens ─────────────────────────────────────────────

describe("resolveTokens", () => {
  test("resolves simple reference: colors.primary → #3b82f6", async () => {
    const files = await parseTokenFiles(TOKENS_DIR);
    const colors = files.filter((f) => f.category === "colors");
    const result = resolveTokens(colors);
    expect(result.flat["colors.primary"]).toBe("#3b82f6");
  });

  test("resolves chained reference: semantic → primitive → value", async () => {
    const files = await parseTokenFiles(TOKENS_DIR);
    const colors = files.filter((f) => f.category === "colors");
    const result = resolveTokens(colors);
    expect(result.flat["colors.primary-hover"]).toBe("#2563eb");
    expect(result.flat["colors.destructive"]).toBe("#ef4444");
  });

  test("tier elision: keys don't contain 'primitive' or 'semantic'", async () => {
    const files = await parseTokenFiles(TOKENS_DIR);
    const result = resolveTokens(files);
    for (const key of Object.keys(result.flat)) {
      expect(key).not.toContain(".primitive.");
      expect(key).not.toContain(".semantic.");
    }
  });

  test("primitive values land directly in flat map", async () => {
    const files = await parseTokenFiles(TOKENS_DIR);
    const colors = files.filter((f) => f.category === "colors");
    const result = resolveTokens(colors);
    expect(result.flat["colors.blue-500"]).toBe("#3b82f6");
    expect(result.flat["colors.white"]).toBe("#ffffff");
  });

  test("spacing tokens resolve correctly", async () => {
    const files = await parseTokenFiles(TOKENS_DIR);
    const spacing = files.filter((f) => f.category === "spacing");
    const result = resolveTokens(spacing);
    expect(result.flat["spacing.sm"]).toBe("0.5rem");
    expect(result.flat["spacing.md"]).toBe("1rem");
    expect(result.flat["spacing.unit"]).toBe("0.25rem");
  });

  test("cycle detection: circular-tokens.yaml throws with S003", () => {
    const circularFile: TokenFile = {
      category: "colors",
      primitive: {
        a: "{colors.primitive.b}",
        b: "{colors.primitive.c}",
        c: "{colors.primitive.a}",
      },
      semantic: { loop: "{colors.primitive.a}" },
      sourcePath: resolve(INVALID_DIR, "circular-tokens.yaml"),
    };
    expect(() => resolveTokens([circularFile])).toThrow();
    try {
      resolveTokens([circularFile]);
    } catch (e: unknown) {
      const err = e as { code: string; message: string };
      expect(err.code).toBe("S003");
      expect(err.message).toContain("circular");
    }
  });

  test("missing ref: missing-ref.yaml throws with S002", () => {
    const missingRefFile: TokenFile = {
      category: "colors",
      primitive: { "blue-500": "#3b82f6" },
      semantic: { primary: "{colors.primitive.nonexistent}" },
      sourcePath: resolve(INVALID_DIR, "missing-ref.yaml"),
    };
    expect(() => resolveTokens([missingRefFile])).toThrow();
    try {
      resolveTokens([missingRefFile]);
    } catch (e: unknown) {
      const err = e as { code: string; message: string };
      expect(err.code).toBe("S002");
      expect(err.message).toContain("nonexistent");
    }
  });

  test("composite tokens: typography sub-properties preserved", async () => {
    const files = await parseTokenFiles(TOKENS_DIR);
    const typo = files.filter((f) => f.category === "typography");
    const result = resolveTokens(typo);
    // Composite tokens expand to individual sub-property keys
    expect(result.flat["typography.body.family"]).toBe(
      "Inter, system-ui, sans-serif",
    );
    expect(result.flat["typography.body.weight"]).toBe(400);
    expect(result.flat["typography.body.line-height"]).toBe(1.6);
    expect(result.flat["typography.heading-xl.size"]).toBe("2.5rem");
    expect(result.flat["typography.heading-xl.letter-spacing"]).toBe("-0.02em");
  });

  test("hash is deterministic: same input → same hash", async () => {
    const files = await parseTokenFiles(TOKENS_DIR);
    const a = resolveTokens(files);
    const b = resolveTokens(files);
    expect(a.hash).toBe(b.hash);
    expect(a.hash).toHaveLength(64);
    expect(a.hash).toMatch(/^[0-9a-f]{64}$/);
  });

  test("references map populated for semantic tokens", async () => {
    const files = await parseTokenFiles(TOKENS_DIR);
    const colors = files.filter((f) => f.category === "colors");
    const result = resolveTokens(colors);
    expect(result.references["colors.primary"]).toBe("colors.blue-500");
    expect(result.references["colors.destructive"]).toBe("colors.red-500");
  });

  test("references map NOT populated for primitive tokens", async () => {
    const files = await parseTokenFiles(TOKENS_DIR);
    const colors = files.filter((f) => f.category === "colors");
    const result = resolveTokens(colors);
    expect(result.references["colors.blue-500"]).toBeUndefined();
    expect(result.references["colors.white"]).toBeUndefined();
  });

  test("all 6 fixture token files resolve without error", async () => {
    const files = await parseTokenFiles(TOKENS_DIR);
    expect(files.length).toBe(6);
    const result = resolveTokens(files);
    expect(Object.keys(result.flat).length).toBeGreaterThan(0);
  });

  test("empty input returns empty flat map", () => {
    const result = resolveTokens([]);
    expect(Object.keys(result.flat)).toHaveLength(0);
    expect(Object.keys(result.references)).toHaveLength(0);
    expect(result.hash).toHaveLength(64);
  });

  test("composite token references tracked in references map", async () => {
    const files = await parseTokenFiles(TOKENS_DIR);
    const typo = files.filter((f) => f.category === "typography");
    const result = resolveTokens(typo);
    // Composite sub-properties that reference primitives tracked
    expect(result.references["typography.body.family"]).toBe(
      "typography.inter",
    );
    expect(result.references["typography.body.size"]).toBe(
      "typography.size-base",
    );
  });

  test("shadows resolve correctly", async () => {
    const files = await parseTokenFiles(TOKENS_DIR);
    const shadows = files.filter((f) => f.category === "shadows");
    const result = resolveTokens(shadows);
    expect(result.flat["shadows.card"]).toBe("0 1px 2px 0 rgb(0 0 0 / 0.05)");
    expect(result.references["shadows.card"]).toBe("shadows.sm");
  });

  test("borders resolve correctly", async () => {
    const files = await parseTokenFiles(TOKENS_DIR);
    const borders = files.filter((f) => f.category === "borders");
    const result = resolveTokens(borders);
    expect(result.flat["borders.width"]).toBe("1px");
    expect(result.flat["borders.radius"]).toBe("0.375rem");
    expect(result.references["borders.radius"]).toBe("borders.radius-md");
  });

  test("motion resolve correctly", async () => {
    const files = await parseTokenFiles(TOKENS_DIR);
    const motion = files.filter((f) => f.category === "motion");
    const result = resolveTokens(motion);
    expect(result.flat["motion.hover"]).toBe("150ms");
    expect(result.flat["motion.easing"]).toBe("cubic-bezier(0.16, 1, 0.3, 1)");
    expect(result.references["motion.hover"]).toBe("motion.fast");
  });
});

// ─── generateCSS ───────────────────────────────────────────────

describe("generateCSS", () => {
  test("primitive values output directly: --color-blue-500: #3b82f6", async () => {
    const files = await parseTokenFiles(TOKENS_DIR);
    const colors = files.filter((f) => f.category === "colors");
    const result = resolveTokens(colors);
    const css = generateCSS(result);
    expect(css).toContain("--color-blue-500: #3b82f6;");
  });

  test("semantic values output var(): --color-primary: var(--color-blue-500)", async () => {
    const files = await parseTokenFiles(TOKENS_DIR);
    const colors = files.filter((f) => f.category === "colors");
    const result = resolveTokens(colors);
    const css = generateCSS(result);
    expect(css).toContain("--color-primary: var(--color-blue-500);");
  });

  test("category plurals mapped: colors→color, shadows→shadow", async () => {
    const files = await parseTokenFiles(TOKENS_DIR);
    const result = resolveTokens(files);
    const css = generateCSS(result);
    expect(css).toContain("--color-");
    expect(css).toContain("--shadow-");
    expect(css).toContain("--border-");
    expect(css).not.toContain("--colors-");
    expect(css).not.toContain("--shadows-");
    expect(css).not.toContain("--borders-");
  });

  test("typography composites expand to individual properties", async () => {
    const files = await parseTokenFiles(TOKENS_DIR);
    const typo = files.filter((f) => f.category === "typography");
    const result = resolveTokens(typo);
    const css = generateCSS(result);
    expect(css).toContain("--typography-heading-xl-family:");
    expect(css).toContain("--typography-heading-xl-size:");
    expect(css).toContain("--typography-heading-xl-weight:");
  });

  test("output wrapped in :root { }", async () => {
    const files = await parseTokenFiles(TOKENS_DIR);
    const result = resolveTokens(files);
    const css = generateCSS(result);
    expect(css).toContain(":root {");
    expect(css.trim().endsWith("}")).toBe(true);
  });

  test("dots become dashes in property names", async () => {
    const files = await parseTokenFiles(TOKENS_DIR);
    const result = resolveTokens(files);
    const css = generateCSS(result);
    // No dots in CSS custom property names
    const propPattern = /--[a-z0-9-]+:/g;
    const matches = css.match(propPattern) ?? [];
    for (const match of matches) {
      expect(match).not.toContain(".");
    }
  });

  test("composite semantic refs use var()", async () => {
    const files = await parseTokenFiles(TOKENS_DIR);
    const typo = files.filter((f) => f.category === "typography");
    const result = resolveTokens(typo);
    const css = generateCSS(result);
    // typography.body.family references typography.inter → should use var()
    expect(css).toContain("--typography-body-family: var(--typography-inter);");
  });
});

// ─── generateTailwindTheme ─────────────────────────────────────

describe("generateTailwindTheme", () => {
  test("imports tailwindcss and tokens.css", async () => {
    const files = await parseTokenFiles(TOKENS_DIR);
    const result = resolveTokens(files);
    const tw = generateTailwindTheme(result);
    expect(tw).toContain('@import "tailwindcss";');
    expect(tw).toContain('@import "./tokens.css";');
  });

  test("@theme block contains var() references", async () => {
    const files = await parseTokenFiles(TOKENS_DIR);
    const result = resolveTokens(files);
    const tw = generateTailwindTheme(result);
    expect(tw).toContain("@theme {");
    expect(tw).toContain("var(--color-primary)");
  });

  test("only semantic tokens in @theme, not primitives", async () => {
    const files = await parseTokenFiles(TOKENS_DIR);
    const colors = files.filter((f) => f.category === "colors");
    const result = resolveTokens(colors);
    const tw = generateTailwindTheme(result);
    const themeBlock = tw.split("@theme {")[1];
    expect(themeBlock).toBeDefined();
    // Semantic tokens present
    expect(themeBlock).toContain("--color-primary");
    // Primitive tokens NOT present in @theme
    expect(themeBlock).not.toContain("--color-blue-500");
    expect(themeBlock).not.toContain("--color-white");
  });

  test("correct property naming in @theme", async () => {
    const files = await parseTokenFiles(TOKENS_DIR);
    const result = resolveTokens(files);
    const tw = generateTailwindTheme(result);
    expect(tw).toContain("--color-primary: var(--color-primary);");
    expect(tw).toContain("--spacing-sm: var(--spacing-sm);");
  });
});
