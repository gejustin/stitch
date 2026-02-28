/**
 * tokens.ts — Token resolution engine.
 *
 * Flattens token files with tier elision, resolves references via
 * topological DFS, detects cycles and missing refs, and generates
 * CSS custom properties + Tailwind @theme blocks.
 */

import type {
  CompositeToken,
  ResolvedTokens,
  TokenFile,
  TokenValue,
} from "../types.js";
import { circularRef, unknownTokenRef } from "./errors.js";
import { hashObject } from "./hasher.js";

// ─── Category Mapping ──────────────────────────────────────────

const CATEGORY_SINGULAR: Record<string, string> = {
  colors: "color",
  shadows: "shadow",
  borders: "border",
  spacing: "spacing",
  typography: "typography",
  motion: "motion",
};

function singularCategory(category: string): string {
  return CATEGORY_SINGULAR[category] ?? category;
}

// ─── Reference Parsing ─────────────────────────────────────────

const REF_PATTERN = /^\{(.+)\}$/;

function parseRef(value: string): string | null {
  const match = REF_PATTERN.exec(value);
  return match?.[1] ?? null;
}

/** Elide "primitive" and "semantic" tiers from a dotted path. */
function elideTier(fullPath: string): string {
  return fullPath.replace(/\.primitive\./, ".").replace(/\.semantic\./, ".");
}

// ─── Flatten ───────────────────────────────────────────────────

interface FlatEntry {
  elidedKey: string;
  value: TokenValue;
  tier: "primitive" | "semantic";
  sourcePath: string;
}

function flattenTokenFiles(tokenFiles: TokenFile[]): FlatEntry[] {
  const entries: FlatEntry[] = [];

  for (const file of tokenFiles) {
    const { category, primitive, semantic, sourcePath } = file;

    for (const [name, value] of Object.entries(primitive)) {
      if (isComposite(value)) {
        for (const [subKey, subVal] of Object.entries(
          value as CompositeToken,
        )) {
          if (subVal !== undefined) {
            entries.push({
              elidedKey: `${category}.${name}.${subKey}`,
              value: subVal,
              tier: "primitive",
              sourcePath,
            });
          }
        }
      } else {
        entries.push({
          elidedKey: `${category}.${name}`,
          value,
          tier: "primitive",
          sourcePath,
        });
      }
    }

    for (const [name, value] of Object.entries(semantic)) {
      if (isComposite(value)) {
        for (const [subKey, subVal] of Object.entries(
          value as CompositeToken,
        )) {
          if (subVal !== undefined) {
            entries.push({
              elidedKey: `${category}.${name}.${subKey}`,
              value: subVal,
              tier: "semantic",
              sourcePath,
            });
          }
        }
      } else {
        entries.push({
          elidedKey: `${category}.${name}`,
          value,
          tier: "semantic",
          sourcePath,
        });
      }
    }
  }

  return entries;
}

function isComposite(value: TokenValue): value is CompositeToken {
  return typeof value === "object" && value !== null;
}

// ─── Resolve ───────────────────────────────────────────────────

export function resolveTokens(tokenFiles: TokenFile[]): ResolvedTokens {
  if (tokenFiles.length === 0) {
    return { flat: {}, references: {}, hash: hashObject({}) };
  }

  const entries = flattenTokenFiles(tokenFiles);

  // Build lookup: elidedKey → entry
  const entryMap = new Map<string, FlatEntry>();
  for (const entry of entries) {
    entryMap.set(entry.elidedKey, entry);
  }

  // Resolved values
  const resolved = new Map<string, string | number>();
  // Reference tracking: semantic elidedKey → primitive elidedKey it references
  const references = new Map<string, string>();

  // DFS state
  const resolving = new Set<string>();

  function resolve(key: string): string | number {
    const cached = resolved.get(key);
    if (cached !== undefined) return cached;

    if (resolving.has(key)) {
      // Build cycle path
      const cycle = [...resolving, key];
      const entry = entryMap.get(key);
      throw circularRef(entry?.sourcePath ?? "unknown", cycle);
    }

    const entry = entryMap.get(key);
    if (!entry) {
      // This shouldn't happen for keys we know about — unknown ref is caught below
      throw new Error(`Internal: no entry for key ${key}`);
    }

    const { value, sourcePath } = entry;

    if (typeof value === "number") {
      resolved.set(key, value);
      return value;
    }

    if (typeof value === "string") {
      const ref = parseRef(value);
      if (!ref) {
        // Literal value
        resolved.set(key, value);
        return value;
      }

      // ref is the full path with tier, e.g. "colors.primitive.blue-500"
      const targetKey = elideTier(ref);

      if (!entryMap.has(targetKey)) {
        const available = [...entryMap.keys()];
        throw unknownTokenRef(sourcePath, 0, ref, available);
      }

      resolving.add(key);
      const resolvedValue = resolve(targetKey);
      resolving.delete(key);

      resolved.set(key, resolvedValue);
      references.set(key, targetKey);
      return resolvedValue;
    }

    // Should not reach — composites are already flattened
    resolved.set(key, String(value));
    return String(value);
  }

  // Resolve all entries
  for (const entry of entries) {
    resolve(entry.elidedKey);
  }

  // Build output
  const flat: Record<string, string | number> = {};
  for (const [k, v] of resolved) {
    flat[k] = v;
  }

  const refs: Record<string, string> = {};
  for (const [k, v] of references) {
    refs[k] = v;
  }

  return { flat, references: refs, hash: hashObject(flat) };
}

// ─── CSS Generation ────────────────────────────────────────────

function toCSSProp(elidedKey: string): string {
  // Split on first dot to get category
  const dotIdx = elidedKey.indexOf(".");
  const category = elidedKey.substring(0, dotIdx);
  const rest = elidedKey.substring(dotIdx + 1);

  const singular = singularCategory(category);
  const name = rest.replace(/\./g, "-");
  return `--${singular}-${name}`;
}

export function generateCSS(tokens: ResolvedTokens): string {
  const lines: string[] = [];
  lines.push(":root {");

  // Sort keys for deterministic output
  const sortedKeys = Object.keys(tokens.flat).sort();

  for (const key of sortedKeys) {
    const prop = toCSSProp(key);
    const ref = tokens.references[key];

    if (ref) {
      // Semantic token → use var() pointing to referenced primitive
      const refProp = toCSSProp(ref);
      lines.push(`\t${prop}: var(${refProp});`);
    } else {
      // Primitive or literal value
      const value = tokens.flat[key];
      lines.push(`\t${prop}: ${value};`);
    }
  }

  lines.push("}");
  return lines.join("\n");
}

// ─── Tailwind Theme Generation ─────────────────────────────────

export function generateTailwindTheme(tokens: ResolvedTokens): string {
  const lines: string[] = [];
  lines.push('@import "tailwindcss";');
  lines.push('@import "./tokens.css";');
  lines.push("");
  lines.push("@source '../components';");
  lines.push("");
  lines.push("@theme {");

  // Only semantic tokens (those with references) go in @theme
  const semanticKeys = Object.keys(tokens.references).sort();

  for (const key of semanticKeys) {
    const prop = toCSSProp(key);
    lines.push(`\t${prop}: var(${prop});`);
  }

  lines.push("}");
  return lines.join("\n");
}
