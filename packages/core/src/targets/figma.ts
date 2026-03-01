/**
 * figma.ts — Figma target module.
 *
 * Deterministic token-to-Figma-Variables transform.
 * Produces a Figma Plugin API script that creates/updates Variables,
 * plus a JSON representation for inspection.
 */

import type {
  FileOutput,
  GenerationContext,
  GenerationResult,
  ResolvedTokens,
  StitchConfig,
  TargetConfig,
  TargetGenerator,
} from "../types.js";

// ─── Token Classification ──────────────────────────────────────

type FigmaVarType = "COLOR" | "FLOAT" | "STRING";

interface TokenMapping {
  type: FigmaVarType;
  figmaValue: FigmaColor | number | string;
}

interface FigmaColor {
  r: number;
  g: number;
  b: number;
  a: number;
}

interface FigmaTokenDef {
  key: string;
  name: string;
  collection: string;
  type: FigmaVarType;
  value: FigmaColor | number | string;
  aliasOf?: string;
}

/** Parse hex color string to Figma normalized RGBA (0-1). */
export function hexToFigmaColor(hex: string): FigmaColor {
  const h = hex.replace("#", "");
  const r = parseInt(h.substring(0, 2), 16) / 255;
  const g = parseInt(h.substring(2, 4), 16) / 255;
  const b = parseInt(h.substring(4, 6), 16) / 255;
  const a = h.length === 8 ? parseInt(h.substring(6, 8), 16) / 255 : 1;
  return {
    r: Math.round(r * 1000) / 1000,
    g: Math.round(g * 1000) / 1000,
    b: Math.round(b * 1000) / 1000,
    a: Math.round(a * 1000) / 1000,
  };
}

/** Parse rem/px string to pixel float. Returns NaN for unparseable values. */
function toPixels(value: string | number, remBase: number): number {
  if (typeof value === "number") return value;
  const str = value.trim();
  if (str.endsWith("rem")) return parseFloat(str) * remBase;
  if (str.endsWith("px")) return parseFloat(str);
  return parseFloat(str);
}

/** Classify a resolved token into a Figma variable mapping. Returns null if unsupported. */
export function classifyToken(
  key: string,
  value: string | number,
  remBase: number,
): TokenMapping | null {
  const parts = key.split(".");
  const category = parts[0];

  // Skip unsupported categories
  if (category === "shadows" || category === "motion") return null;

  // Colors → COLOR
  if (category === "colors") {
    if (typeof value === "string" && value.startsWith("#")) {
      return { type: "COLOR", figmaValue: hexToFigmaColor(value) };
    }
    return null;
  }

  // Spacing → FLOAT (rem to px)
  if (category === "spacing") {
    const px = toPixels(value, remBase);
    return Number.isNaN(px) ? null : { type: "FLOAT", figmaValue: px };
  }

  // Borders → FLOAT (rem or px to float)
  if (category === "borders") {
    const px = toPixels(value, remBase);
    return Number.isNaN(px) ? null : { type: "FLOAT", figmaValue: px };
  }

  // Typography — context-dependent
  if (category === "typography") {
    // Composite sub-keys: typography.body.family, typography.body.size, etc.
    if (parts.length >= 3) {
      const subProp = parts[parts.length - 1]!;
      if (subProp === "family") {
        return { type: "STRING", figmaValue: String(value) };
      }
      if (
        subProp === "size" ||
        subProp === "weight" ||
        subProp === "line-height"
      ) {
        const px = toPixels(value, remBase);
        return Number.isNaN(px) ? null : { type: "FLOAT", figmaValue: px };
      }
      if (subProp === "letter-spacing") {
        return { type: "STRING", figmaValue: String(value) };
      }
      return null;
    }
    // Flat primitives: typography.inter, typography.size-base, etc.
    if (typeof value === "string") {
      if (value.endsWith("rem") || value.endsWith("px")) {
        const px = toPixels(value, remBase);
        return Number.isNaN(px) ? null : { type: "FLOAT", figmaValue: px };
      }
      if (value.endsWith("em")) {
        return { type: "STRING", figmaValue: value };
      }
      // Font family or other string
      return { type: "STRING", figmaValue: value };
    }
    if (typeof value === "number") {
      return { type: "FLOAT", figmaValue: value };
    }
    return null;
  }

  return null;
}

// ─── Token Transform ──────────────────────────────────────────

/** Convert a token key to Figma collection name + variable name. */
function toFigmaNames(key: string): { collection: string; name: string } {
  const dotIdx = key.indexOf(".");
  const category = key.substring(0, dotIdx);
  const rest = key.substring(dotIdx + 1);
  return {
    collection: category.charAt(0).toUpperCase() + category.slice(1),
    name: rest.replace(/\./g, "/"),
  };
}

/** Build the ordered list of Figma token definitions from resolved tokens. */
export function buildFigmaTokenDefs(
  tokens: ResolvedTokens,
  remBase: number,
): { defs: FigmaTokenDef[]; warnings: string[] } {
  const defs: FigmaTokenDef[] = [];
  const warnings: string[] = [];

  const sortedKeys = Object.keys(tokens.flat).sort();

  for (const key of sortedKeys) {
    const value = tokens.flat[key]!;
    const mapping = classifyToken(key, value, remBase);

    if (!mapping) {
      const category = key.split(".")[0];
      if (category === "shadows") {
        warnings.push(`Skipped ${key}: Figma has no variable type for shadows`);
      } else if (category === "motion") {
        warnings.push(`Skipped ${key}: Figma has no variable type for motion`);
      }
      continue;
    }

    const { collection, name } = toFigmaNames(key);
    const aliasTarget = tokens.references[key];

    if (aliasTarget) {
      // Semantic token — verify alias target is also mappable
      const aliasMapping = classifyToken(
        aliasTarget,
        tokens.flat[aliasTarget]!,
        remBase,
      );
      if (aliasMapping) {
        defs.push({
          key,
          name,
          collection,
          type: mapping.type,
          value: mapping.figmaValue,
          aliasOf: aliasTarget,
        });
      } else {
        // Alias target unmappable — use literal value instead
        defs.push({
          key,
          name,
          collection,
          type: mapping.type,
          value: mapping.figmaValue,
        });
      }
    } else {
      defs.push({
        key,
        name,
        collection,
        type: mapping.type,
        value: mapping.figmaValue,
      });
    }
  }

  return { defs, warnings };
}

// ─── Plugin Script Generation ─────────────────────────────────

function serializeValue(
  type: FigmaVarType,
  value: FigmaColor | number | string,
): string {
  if (type === "COLOR") {
    const c = value as FigmaColor;
    return `{ r: ${c.r}, g: ${c.g}, b: ${c.b}, a: ${c.a} }`;
  }
  if (type === "FLOAT") {
    return String(value);
  }
  return JSON.stringify(value);
}

/** Generate the Figma Plugin API TypeScript script. */
export function generatePluginScript(defs: FigmaTokenDef[]): string {
  const lines: string[] = [];

  lines.push("// Generated by Stitch — import-tokens.ts");
  lines.push(
    "// Run as a Figma plugin to sync design tokens as Figma Variables",
  );
  lines.push("");
  lines.push("async function main() {");
  lines.push("\tconst collections = new Map<string, VariableCollection>();");
  lines.push("\tconst variables = new Map<string, Variable>();");
  lines.push("");

  // Phase 1: Create collections
  const collectionNames = [...new Set(defs.map((d) => d.collection))];
  lines.push("\t// Phase 1: Create collections");
  for (const name of collectionNames) {
    lines.push(
      `\tcollections.set(${JSON.stringify(name)}, figma.variables.createVariableCollection(${JSON.stringify(name)}));`,
    );
  }
  lines.push("");

  // Phase 2: Primitive variables (no aliasOf)
  const primitives = defs.filter((d) => !d.aliasOf);
  if (primitives.length > 0) {
    lines.push("\t// Phase 2: Create primitive variables");
    for (const def of primitives) {
      const varKey = JSON.stringify(def.key);
      const colRef = `collections.get(${JSON.stringify(def.collection)})!`;
      lines.push(
        `\tvariables.set(${varKey}, figma.variables.createVariable(${JSON.stringify(def.name)}, ${colRef}, ${JSON.stringify(def.type)}));`,
      );
      lines.push(
        `\tvariables.get(${varKey})!.setValueForMode(${colRef}.modes[0]!.modeId, ${serializeValue(def.type, def.value)});`,
      );
    }
    lines.push("");
  }

  // Phase 3: Semantic variables (with aliases)
  const semantics = defs.filter((d) => d.aliasOf);
  if (semantics.length > 0) {
    lines.push("\t// Phase 3: Create semantic variables with aliases");
    for (const def of semantics) {
      const varKey = JSON.stringify(def.key);
      const colRef = `collections.get(${JSON.stringify(def.collection)})!`;
      const aliasRef = `variables.get(${JSON.stringify(def.aliasOf)})!`;
      lines.push(
        `\tvariables.set(${varKey}, figma.variables.createVariable(${JSON.stringify(def.name)}, ${colRef}, ${JSON.stringify(def.type)}));`,
      );
      lines.push(
        `\tvariables.get(${varKey})!.setValueForMode(${colRef}.modes[0]!.modeId, figma.variables.createVariableAlias(${aliasRef}));`,
      );
    }
    lines.push("");
  }

  lines.push(
    `\tconsole.log(\`Imported \${variables.size} variables into \${collections.size} collections\`);`,
  );
  lines.push("}");
  lines.push("");
  lines.push('main().then(() => figma.closePlugin("Done"));');
  lines.push("");

  return lines.join("\n");
}

/** Generate the JSON representation of token definitions. */
export function generateVariablesJSON(defs: FigmaTokenDef[]): string {
  const output = defs.map((d) => ({
    key: d.key,
    name: d.name,
    collection: d.collection,
    type: d.type,
    value: d.value,
    ...(d.aliasOf ? { aliasOf: d.aliasOf } : {}),
  }));
  return JSON.stringify(output, null, "\t");
}

// ─── File Generation ──────────────────────────────────────────

/** Produce the Figma target output files from resolved tokens. */
export function generateFigmaTokenFiles(
  tokens: ResolvedTokens,
  remBase: number,
): { files: FileOutput[]; warnings: string[] } {
  const { defs, warnings } = buildFigmaTokenDefs(tokens, remBase);
  return {
    files: [
      {
        path: "import-tokens.ts",
        content: generatePluginScript(defs),
        hash: "",
      },
      {
        path: "variables.json",
        content: generateVariablesJSON(defs),
        hash: "",
      },
    ],
    warnings,
  };
}

// ─── TargetGenerator Implementation ─────────────────────────────

/** Figma target — deterministic token sync. No AI in tokens-only mode. */
export const FigmaTarget: TargetGenerator = {
  name: "figma",
  requiresAI: false,

  async generate(ctx: GenerationContext): Promise<GenerationResult> {
    const mode = ctx.targetConfig.options?.mode ?? "tokens-only";
    if (mode === "tokens-only") {
      return {
        component: ctx.component.name,
        status: "succeeded" as const,
        retries: 0,
        usage: { inputTokens: 0, outputTokens: 0 },
      };
    }
    // Phase 3: AI component gen — not implemented yet
    return {
      component: ctx.component.name,
      status: "failed" as const,
      error: {
        code: "A002",
        severity: "component",
        message: "Figma component generation not yet implemented",
      },
      retries: 0,
      usage: { inputTokens: 0, outputTokens: 0 },
    };
  },

  scaffold(
    _succeededNames: string[],
    _config: StitchConfig,
    _targetConfig: TargetConfig,
  ): FileOutput[] {
    return [];
  },

  generateTokenOutput(
    tokens: ResolvedTokens,
    _config: StitchConfig,
    targetConfig: TargetConfig,
  ): FileOutput[] {
    const remBase = targetConfig.options?.remBase ?? 16;
    const { files, warnings } = generateFigmaTokenFiles(tokens, remBase);
    // Warnings logged to console — engine can capture these via events later
    for (const w of warnings) {
      console.warn(`[figma] ${w}`);
    }
    return files;
  },
};
