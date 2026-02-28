import { createHash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import Ajv2020 from "ajv/dist/2020.js";
import { parse as parseYaml } from "yaml";
import type { ParsedComponent, StitchConfig, TokenFile } from "../types.js";

const require = createRequire(import.meta.url);
const componentSchema = require("../../schemas/component.schema.json");
const tokenSchema = require("../../schemas/token.schema.json");

// ─── Error Helpers ─────────────────────────────────────────────

interface StitchParseError extends Error {
  code: string;
  sourcePath: string;
}

function parseError(message: string, sourcePath: string): StitchParseError {
  const err = new Error(message) as StitchParseError;
  err.code = "S001";
  err.sourcePath = sourcePath;
  return err;
}

// ─── Schema Validators ────────────────────────────────────────

const ajv = new Ajv2020({ allErrors: true });
const validateComponent = ajv.compile(componentSchema);
const validateToken = ajv.compile(tokenSchema);

// ─── Helpers ───────────────────────────────────────────────────

async function readYamlFiles(
  dir: string,
): Promise<{ path: string; content: string }[]> {
  let entries: string[];
  try {
    entries = await readdir(dir);
  } catch {
    return [];
  }

  const yamlFiles = entries.filter((f) => f.endsWith(".yaml")).sort();
  const results: { path: string; content: string }[] = [];

  for (const file of yamlFiles) {
    const filePath = resolve(dir, file);
    const content = await readFile(filePath, "utf-8");
    results.push({ path: filePath, content });
  }

  return results;
}

function parseYamlSafe(content: string, filePath: string): unknown {
  try {
    return parseYaml(content);
  } catch {
    throw parseError(`Invalid YAML in ${filePath}`, filePath);
  }
}

// ─── Token Parsing ─────────────────────────────────────────────

export async function parseTokenFiles(dir: string): Promise<TokenFile[]> {
  const files = await readYamlFiles(dir);
  const tokens: TokenFile[] = [];

  for (const { path: filePath, content } of files) {
    const data = parseYamlSafe(content, filePath) as Record<string, unknown>;

    if (!validateToken(data)) {
      const msg = validateToken.errors
        ?.map((e) => `${e.instancePath} ${e.message}`)
        .join("; ");
      throw parseError(
        `Token schema violation in ${filePath}: ${msg}`,
        filePath,
      );
    }

    const topKeys = Object.keys(data);
    const category = topKeys[0];
    if (!category) {
      throw parseError(`Empty token file: ${filePath}`, filePath);
    }
    const categoryData = data[category] as Record<string, unknown>;

    tokens.push({
      category,
      primitive: (categoryData["primitive"] ?? {}) as TokenFile["primitive"],
      semantic: (categoryData["semantic"] ?? {}) as TokenFile["semantic"],
      sourcePath: filePath,
    });
  }

  return tokens;
}

// ─── Component Parsing ─────────────────────────────────────────

export async function parseComponentSpecs(
  dir: string,
): Promise<ParsedComponent[]> {
  const files = await readYamlFiles(dir);
  const components: ParsedComponent[] = [];

  for (const { path: filePath, content } of files) {
    const data = parseYamlSafe(content, filePath) as Record<string, unknown>;

    if (!validateComponent(data)) {
      const msg = validateComponent.errors
        ?.map((e) => `${e.instancePath} ${e.message}`)
        .join("; ");
      throw parseError(
        `Component schema violation in ${filePath}: ${msg}`,
        filePath,
      );
    }

    const specHash = createHash("sha256").update(content).digest("hex");

    const comp = data as Record<string, unknown>;
    const parsed: ParsedComponent = {
      name: comp["name"] as string,
      description: comp["description"] as string,
      tokens: (comp["tokens"] ?? { uses: [] }) as ParsedComponent["tokens"],
      specHash,
      sourcePath: filePath,
    };
    if (comp["category"] !== undefined)
      parsed.category = comp["category"] as string;
    if (comp["variants"] !== undefined)
      parsed.variants = comp["variants"] as ParsedComponent["variants"];
    if (comp["sizes"] !== undefined)
      parsed.sizes = comp["sizes"] as ParsedComponent["sizes"];
    if (comp["behavior"] !== undefined)
      parsed.behavior = comp["behavior"] as ParsedComponent["behavior"];
    if (comp["slots"] !== undefined)
      parsed.slots = comp["slots"] as ParsedComponent["slots"];
    if (comp["composition"] !== undefined)
      parsed.composition = comp[
        "composition"
      ] as ParsedComponent["composition"];
    if (comp["accessibility"] !== undefined)
      parsed.accessibility = comp[
        "accessibility"
      ] as ParsedComponent["accessibility"];
    components.push(parsed);
  }

  return components;
}

// ─── Convenience ───────────────────────────────────────────────

export async function parseSpecs(config: StitchConfig): Promise<{
  tokens: TokenFile[];
  components: ParsedComponent[];
}> {
  const [tokens, components] = await Promise.all([
    parseTokenFiles(config.tokens),
    parseComponentSpecs(config.components),
  ]);

  return { tokens, components };
}
