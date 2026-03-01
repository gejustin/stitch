import { createHash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import Ajv2020 from "ajv/dist/2020.js";
import { parse as parseYaml } from "yaml";
import type { ParsedComponent, StitchConfig, TokenFile } from "../types.js";
import { StitchDiagnostic } from "./errors.js";

const require = createRequire(import.meta.url);
const componentSchema = require("../../schemas/component.schema.json");
const tokenSchema = require("../../schemas/token.schema.json");

// ─── Schema Validators (lazy-init on first use) ───────────────

type AjvValidator = ReturnType<InstanceType<typeof Ajv2020>["compile"]>;
let _validateComponent: AjvValidator | undefined;
let _validateToken: AjvValidator | undefined;

function getComponentValidator(): AjvValidator {
  if (!_validateComponent) {
    const ajv = new Ajv2020({ allErrors: true });
    _validateComponent = ajv.compile(componentSchema);
    // Compile token validator on same instance while we're at it
    _validateToken = ajv.compile(tokenSchema);
  }
  return _validateComponent;
}

function getTokenValidator(): AjvValidator {
  if (!_validateToken) {
    // Triggers both validators via shared init
    getComponentValidator();
  }
  return _validateToken!;
}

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

  return Promise.all(
    yamlFiles.map(async (file) => {
      const filePath = resolve(dir, file);
      const content = await readFile(filePath, "utf-8");
      return { path: filePath, content };
    }),
  );
}

function parseYamlSafe(content: string, filePath: string): unknown {
  try {
    return parseYaml(content);
  } catch {
    throw new StitchDiagnostic(
      "S001",
      "fatal",
      `Invalid YAML in ${filePath}`,
      filePath,
    );
  }
}

// ─── Token Parsing ─────────────────────────────────────────────

export async function parseTokenFiles(dir: string): Promise<TokenFile[]> {
  const files = await readYamlFiles(dir);
  const tokens: TokenFile[] = [];

  for (const { path: filePath, content } of files) {
    const data = parseYamlSafe(content, filePath) as Record<string, unknown>;

    const tokenValidator = getTokenValidator();
    if (!tokenValidator(data)) {
      const msg = tokenValidator.errors
        ?.map((e) => `${e.instancePath} ${e.message}`)
        .join("; ");
      throw new StitchDiagnostic(
        "S001",
        "fatal",
        `Token schema violation in ${filePath}: ${msg}`,
        filePath,
      );
    }

    const topKeys = Object.keys(data);
    const category = topKeys[0];
    if (!category) {
      throw new StitchDiagnostic(
        "S001",
        "fatal",
        `Empty token file: ${filePath}`,
        filePath,
      );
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

    const componentValidator = getComponentValidator();
    if (!componentValidator(data)) {
      const msg = componentValidator.errors
        ?.map((e) => `${e.instancePath} ${e.message}`)
        .join("; ");
      throw new StitchDiagnostic(
        "S001",
        "fatal",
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
    if (comp["defaults"] !== undefined)
      parsed.defaults = comp["defaults"] as ParsedComponent["defaults"];
    if (comp["props"] !== undefined)
      parsed.props = comp["props"] as ParsedComponent["props"];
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
