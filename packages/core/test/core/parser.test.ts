import { describe, expect, test } from "bun:test";
import { resolve } from "node:path";
import {
  parseComponentSpecs,
  parseSpecs,
  parseTokenFiles,
} from "../../src/core/parser";
import type { StitchConfig } from "../../src/types";

const FIXTURES = resolve(import.meta.dir, "../fixtures/specs");
const TOKENS_DIR = resolve(FIXTURES, "tokens");
const COMPONENTS_DIR = resolve(FIXTURES, "components");
const INVALID_DIR = resolve(import.meta.dir, "../fixtures/invalid");

// ─── Token Parsing ─────────────────────────────────────────────

describe("parseTokenFiles", () => {
  test("parses colors.yaml — category extracted from top-level key", async () => {
    const tokens = await parseTokenFiles(TOKENS_DIR);
    const colors = tokens.find((t) => t.category === "colors");
    expect(colors).toBeDefined();
    expect(colors?.category).toBe("colors");
    expect(colors?.primitive["blue-500"]).toBe("#3b82f6");
    expect(colors?.semantic["primary"]).toBe("{colors.primitive.blue-500}");
  });

  test("parses typography.yaml — composite tokens preserved", async () => {
    const tokens = await parseTokenFiles(TOKENS_DIR);
    const typo = tokens.find((t) => t.category === "typography");
    expect(typo).toBeDefined();
    const body = typo?.semantic["body"];
    expect(typeof body).toBe("object");
    expect((body as Record<string, unknown>)["family"]).toBe(
      "{typography.primitive.inter}",
    );
    expect((body as Record<string, unknown>)["weight"]).toBe(400);
    expect((body as Record<string, unknown>)["line-height"]).toBe(1.6);
  });

  test("parses spacing.yaml — cross-category ref strings preserved (not resolved)", async () => {
    const tokens = await parseTokenFiles(TOKENS_DIR);
    const spacing = tokens.find((t) => t.category === "spacing");
    expect(spacing).toBeDefined();
    expect(spacing?.semantic["sm"]).toBe("{spacing.primitive.2}");
    expect(spacing?.semantic["md"]).toBe("{spacing.primitive.4}");
  });

  test("multiple token files return array of TokenFile", async () => {
    const tokens = await parseTokenFiles(TOKENS_DIR);
    expect(tokens.length).toBe(6); // colors, typography, spacing, shadows, borders, motion
    const categories = tokens.map((t) => t.category).sort();
    expect(categories).toEqual([
      "borders",
      "colors",
      "motion",
      "shadows",
      "spacing",
      "typography",
    ]);
  });

  test("sourcePath is absolute", async () => {
    const tokens = await parseTokenFiles(TOKENS_DIR);
    for (const token of tokens) {
      expect(token.sourcePath.startsWith("/")).toBe(true);
      expect(token.sourcePath.endsWith(".yaml")).toBe(true);
    }
  });

  test("empty directory returns empty array", async () => {
    const emptyDir = resolve(import.meta.dir, "../fixtures/empty-tokens");
    await Bun.write(resolve(emptyDir, ".gitkeep"), "");
    const tokens = await parseTokenFiles(emptyDir);
    expect(tokens).toEqual([]);
  });

  test("invalid YAML throws with code S001", async () => {
    const badDir = resolve(import.meta.dir, "../fixtures/bad-yaml-tokens");
    await Bun.write(resolve(badDir, "broken.yaml"), "{ invalid: yaml: : :");
    try {
      await parseTokenFiles(badDir);
      expect(true).toBe(false); // should not reach
    } catch (e: unknown) {
      const err = e as { code: string; sourcePath: string };
      expect(err.code).toBe("S001");
      expect(err.sourcePath).toContain("broken.yaml");
    }
  });
});

// ─── Component Parsing ─────────────────────────────────────────

describe("parseComponentSpecs", () => {
  test("parses button.yaml — all fields present", async () => {
    const comps = await parseComponentSpecs(COMPONENTS_DIR);
    const btn = comps.find((c) => c.name === "Button");
    expect(btn).toBeDefined();
    expect(btn?.description).toContain("primary action trigger");
    expect(btn?.tokens.uses).toContain("colors.primary");
    expect(btn?.variants).toBeDefined();
    expect(btn?.variants?.["primary"]).toContain("Bold");
    expect(btn?.sizes).toBeDefined();
    expect(btn?.behavior).toBeDefined();
    expect(btn?.behavior?.length).toBeGreaterThan(0);
    expect(btn?.slots).toBeDefined();
    expect(btn?.slots?.["icon"]!.position).toBe("leading");
    expect(btn?.accessibility).toBeDefined();
    expect(btn?.accessibility?.["touch-target"]).toBe("44x44");
    // New fields
    expect(btn?.defaults).toEqual({ variant: "primary", size: "md" });
    expect(btn?.props?.["isLoading"]).toBeDefined();
    expect(btn?.props?.["isLoading"]?.type).toBe("boolean");
    expect(btn?.props?.["isLoading"]?.default).toBe(false);
    expect(btn?.accessibility?.pattern).toBe("Button");
    expect(btn?.accessibility?.keyboard).toEqual({
      Enter: "Activate button",
      Space: "Activate button",
    });
  });

  test("parses card.yaml — slots parsed correctly", async () => {
    const comps = await parseComponentSpecs(COMPONENTS_DIR);
    const card = comps.find((c) => c.name === "Card");
    expect(card).toBeDefined();
    expect(card?.slots).toBeDefined();
    expect(Object.keys(card?.slots ?? {})).toEqual([
      "header",
      "children",
      "footer",
    ]);
    expect(card?.slots?.["header"]!.position).toBe("leading");
    expect(card?.slots?.["children"]!.required).toBe(true);
    expect(card?.slots?.["footer"]!.position).toBe("trailing");
  });

  test("parses combobox.yaml — composition with state defs", async () => {
    const comps = await parseComponentSpecs(COMPONENTS_DIR);
    const combo = comps.find((c) => c.name === "Combobox");
    expect(combo).toBeDefined();
    expect(combo?.composition).toBeDefined();
    expect(combo?.composition?.components.uses).toContain("Input");
    expect(combo?.composition?.components.uses).toContain("Tag");
    expect(combo?.composition?.state).toBeDefined();
    expect(combo?.composition?.state?.["open"]!.type).toBe("boolean");
    expect(combo?.composition?.state?.["open"]!.initial).toBe(false);
    expect(combo?.composition?.state?.["value"]!.type).toBe(
      "string | string[] | null",
    );
    // New fields
    expect(combo?.defaults).toEqual({ variant: "default", size: "md" });
    expect(combo?.props?.["onSelect"]?.type).toBe("(value: string) => void");
    expect(combo?.props?.["placeholder"]?.default).toBe("Search...");
    expect(combo?.accessibility?.pattern).toBe("Combobox");
    expect(combo?.accessibility?.keyboard?.["ArrowDown"]).toBe(
      "Open dropdown or move highlight down",
    );
  });

  test("specHash is deterministic — same file parsed twice yields same hash", async () => {
    const first = await parseComponentSpecs(COMPONENTS_DIR);
    const second = await parseComponentSpecs(COMPONENTS_DIR);
    const btn1 = first.find((c) => c.name === "Button");
    const btn2 = second.find((c) => c.name === "Button");
    expect(btn1).toBeDefined();
    expect(btn2).toBeDefined();
    expect(btn1?.specHash).toBe(btn2?.specHash);
    expect(btn1?.specHash.length).toBe(64); // SHA-256 hex
  });

  test("specHash changes when content changes", async () => {
    const comps = await parseComponentSpecs(COMPONENTS_DIR);
    const btn = comps.find((c) => c.name === "Button");
    const card = comps.find((c) => c.name === "Card");
    expect(btn).toBeDefined();
    expect(card).toBeDefined();
    expect(btn?.specHash).not.toBe(card?.specHash);
  });

  test("PascalCase name validated — rejects non-PascalCase", async () => {
    const badDir = resolve(import.meta.dir, "../fixtures/bad-name-comps");
    await Bun.write(
      resolve(badDir, "bad.yaml"),
      "name: lowercase\ndescription: nope\n",
    );
    try {
      await parseComponentSpecs(badDir);
      expect(true).toBe(false);
    } catch (e: unknown) {
      const err = e as { code: string };
      expect(err.code).toBe("S001");
    }
  });

  test("missing required fields rejected — bad-schema.yaml", async () => {
    const badSchemaDir = resolve(
      import.meta.dir,
      "../fixtures/bad-schema-only",
    );
    // Copy bad-schema.yaml into isolated dir so other invalid files don't interfere
    const src = resolve(INVALID_DIR, "bad-schema.yaml");
    const dest = resolve(badSchemaDir, "bad-schema.yaml");
    await Bun.write(dest, await Bun.file(src).text());
    try {
      await parseComponentSpecs(badSchemaDir);
      expect(true).toBe(false);
    } catch (e: unknown) {
      const err = e as { code: string; sourcePath: string };
      expect(err.code).toBe("S001");
      expect(err.sourcePath).toContain("bad-schema.yaml");
    }
  });

  test("sourcePath is absolute", async () => {
    const comps = await parseComponentSpecs(COMPONENTS_DIR);
    for (const comp of comps) {
      expect(comp.sourcePath.startsWith("/")).toBe(true);
      expect(comp.sourcePath.endsWith(".yaml")).toBe(true);
    }
  });

  test("empty directory returns empty array", async () => {
    const emptyDir = resolve(import.meta.dir, "../fixtures/empty-comps");
    await Bun.write(resolve(emptyDir, ".gitkeep"), "");
    const comps = await parseComponentSpecs(emptyDir);
    expect(comps).toEqual([]);
  });
});

// ─── Integration ───────────────────────────────────────────────

describe("parseSpecs", () => {
  test("loads both tokens and components from config", async () => {
    const config: StitchConfig = {
      name: "test",
      version: "0.1.0",
      tokens: TOKENS_DIR,
      components: COMPONENTS_DIR,
      targets: {},
      rootDir: FIXTURES,
    };
    const result = await parseSpecs(config);
    expect(result.tokens.length).toBe(6);
    expect(result.components.length).toBe(3);
    expect(result.tokens.find((t) => t.category === "colors")).toBeDefined();
    expect(result.components.find((c) => c.name === "Button")).toBeDefined();
  });

  test("empty dirs return empty arrays", async () => {
    const emptyTokens = resolve(import.meta.dir, "../fixtures/empty-tokens");
    const emptyComps = resolve(import.meta.dir, "../fixtures/empty-comps");
    await Bun.write(resolve(emptyTokens, ".gitkeep"), "");
    await Bun.write(resolve(emptyComps, ".gitkeep"), "");
    const config: StitchConfig = {
      name: "test",
      version: "0.1.0",
      tokens: emptyTokens,
      components: emptyComps,
      targets: {},
      rootDir: import.meta.dir,
    };
    const result = await parseSpecs(config);
    expect(result.tokens).toEqual([]);
    expect(result.components).toEqual([]);
  });
});
