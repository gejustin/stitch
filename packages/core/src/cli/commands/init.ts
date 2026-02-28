/**
 * init.ts — Scaffold a new Stitch design system.
 *
 * Interactive mode (default): collects intent via @clack/prompts, uses AI
 * to generate design prompt + color tokens.
 * Non-interactive mode (--no-interactive): template-only, for CI/scripting.
 */

import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { basename, join, resolve } from "node:path";
import type { Command } from "commander";
import * as p from "@clack/prompts";
import type { InitAIConfig } from "../../ai/init-gen.js";
import {
  generateColorTokens,
  generateDesignPrompt,
} from "../../ai/init-gen.js";
import {
  ALERT_YAML,
  BADGE_YAML,
  BORDERS_YAML,
  BUTTON_YAML,
  CARD_YAML,
  COLORS_YAML,
  INPUT_YAML,
  MOTION_YAML,
  SHADOWS_YAML,
  SPACING_YAML,
  TABS_YAML,
  TYPOGRAPHY_YAML,
  designPromptTemplate,
} from "../../templates/index.js";
import { ExitCode } from "../exit-codes.js";

const CONFIG_FILE = "stitch.config.yaml";

// ─── Available starter components ──────────────────────────────

const AVAILABLE_COMPONENTS = [
  "Button",
  "Badge",
  "Card",
  "Input",
  "Tabs",
  "Alert",
] as const;
type ComponentName = (typeof AVAILABLE_COMPONENTS)[number];

const DEFAULT_SELECTED: ComponentName[] = ["Button", "Badge", "Card", "Input"];

function getComponentTemplate(name: ComponentName): string {
  const map: Record<ComponentName, string> = {
    Button: BUTTON_YAML,
    Badge: BADGE_YAML,
    Card: CARD_YAML,
    Input: INPUT_YAML,
    Tabs: TABS_YAML,
    Alert: ALERT_YAML,
  };
  return map[name];
}

// ─── Command registration ──────────────────────────────────────

/** Exported action for lazy-loading from CLI entry point */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function initAction(
  name: string | undefined,
  opts: any,
): Promise<void> {
  try {
    const cwd = process.cwd();

    if (existsSync(join(cwd, CONFIG_FILE)) && !opts.force) {
      console.error(`${CONFIG_FILE} already exists. Use --force to overwrite.`);
      process.exit(ExitCode.ERROR);
    }

    const isTTY = process.stdout.isTTY && process.stdin.isTTY;

    if (opts.interactive !== false && isTTY) {
      await runInteractiveInit(cwd, name, opts.force);
    } else {
      const projectName = name ?? basename(cwd);
      await runTemplateInit(projectName, cwd, opts.force, DEFAULT_SELECTED);
    }
  } catch (err) {
    if (isCancel(err)) {
      p.cancel("Setup cancelled.");
      process.exit(ExitCode.SUCCESS);
    }
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(ExitCode.ERROR);
  }
}

export function registerInitCommand(program: Command): void {
  program
    .command("init [name]")
    .description("Scaffold a new Stitch design system")
    .option("-f, --force", "overwrite existing files")
    .option("--no-interactive", "skip interactive prompts, use templates only")
    .action(initAction);
}

// ─── Interactive flow ──────────────────────────────────────────

async function runInteractiveInit(
  cwd: string,
  nameArg: string | undefined,
  force: boolean,
): Promise<void> {
  p.intro("Stitch — Design System Setup");

  // 1. Project name
  const projectName =
    nameArg ?? (await promptText("Project name?", basename(cwd)));

  // 2. AI provider
  const provider = await p.select({
    message: "AI provider for code generation?",
    options: [
      { value: "anthropic" as const, label: "Anthropic (API key)" },
      { value: "vertex" as const, label: "Google Vertex AI" },
    ],
  });
  if (isCancel(provider)) throw provider;

  // 3. Credential collection
  const aiConfig = await collectCredentials(provider);

  // 4. Description
  const description = await promptText(
    "Describe your design system.\nVibes, intent, audience, constraints — whatever you have.",
    "Clean, modern, professional. Light theme by default.",
  );

  // 5. Color palette
  const palette = await promptText(
    "Describe your color palette.\nHex values, color names, vibes — anything works.",
    "Blue primary, neutral grays. Warm and approachable.",
  );

  // 6. AI generation (if available)
  let aiPrompt: string | null = null;
  let aiColors: string | null = null;
  let aiRecommendedComponents: string[] = [];

  if (aiConfig) {
    const s = p.spinner();

    // Generate design prompt + component recommendations
    s.start("Generating design prompt + analyzing components...");
    try {
      const result = await generateDesignPrompt(
        aiConfig,
        description,
        projectName,
        [...AVAILABLE_COMPONENTS],
      );
      aiPrompt = result.prompt;
      aiRecommendedComponents = result.components;
      s.stop("Generated design prompt + analyzed components");
    } catch (err) {
      s.stop("Design prompt generation failed — using template");
      p.log.warn(err instanceof Error ? err.message : String(err));
    }

    // Generate color tokens
    s.start("Generating color tokens...");
    try {
      aiColors = await generateColorTokens(aiConfig, description, palette);
      if (aiColors) {
        s.stop("Generated color tokens");
      } else {
        s.stop("Color validation failed — using template");
      }
    } catch (err) {
      s.stop("Color generation failed — using template");
      p.log.warn(err instanceof Error ? err.message : String(err));
    }
  } else {
    p.log.info(
      "No AI credentials — using templates. Edit files after init or re-run with a key.",
    );
  }

  // 7. Component selection
  const preSelected =
    aiRecommendedComponents.length > 0
      ? aiRecommendedComponents
      : DEFAULT_SELECTED;

  const selectedComponents = await p.multiselect({
    message:
      "Starter components" +
      (aiRecommendedComponents.length > 0
        ? " (AI recommendations pre-selected)"
        : ""),
    options: AVAILABLE_COMPONENTS.map((name) => ({
      value: name,
      label: name,
    })),
    initialValues: [...preSelected],
    required: false,
  });
  if (isCancel(selectedComponents)) throw selectedComponents;

  const components =
    (selectedComponents as ComponentName[]).length > 0
      ? (selectedComponents as ComponentName[])
      : DEFAULT_SELECTED;

  // 8. Scaffold
  const s = p.spinner();
  s.start("Scaffolding project...");

  await scaffoldProject({
    cwd,
    projectName,
    force,
    components,
    provider,
    aiConfig,
    description,
    designPrompt: aiPrompt,
    colorsYaml: aiColors,
  });

  s.stop("Scaffolded project");

  // 9. Outro
  const componentList = components.map((c) => c.toLowerCase()).join(", ");
  p.outro(`Created ${projectName}

  Next: stitch compile --target react
        cd dist && bun install && bun storybook

  Components: ${componentList}${!aiConfig ? "\n  Tip: set ANTHROPIC_API_KEY for AI-generated design prompt + colors" : ""}`);
}

// ─── Credential collection ─────────────────────────────────────

async function collectCredentials(
  provider: "anthropic" | "vertex",
): Promise<InitAIConfig | null> {
  if (provider === "anthropic") {
    return collectAnthropicCredentials();
  }
  return collectVertexCredentials();
}

function isValidAnthropicKey(key: string): boolean {
  return key.startsWith("sk-ant-");
}

function isValidGcpProjectId(id: string): boolean {
  return /^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(id);
}

async function collectAnthropicCredentials(): Promise<InitAIConfig | null> {
  const envKey = process.env["ANTHROPIC_API_KEY"];

  if (envKey) {
    if (!isValidAnthropicKey(envKey)) {
      p.log.warning(
        "ANTHROPIC_API_KEY does not start with 'sk-ant-' — may be invalid",
      );
    }
    p.log.success("Found ANTHROPIC_API_KEY — AI-assisted setup enabled");
    return { provider: "anthropic", apiKey: envKey };
  }

  p.log.warning("No ANTHROPIC_API_KEY in environment.");
  p.log.info("Get one: https://console.anthropic.com/settings/keys");

  const pastedKey = await p.password({
    message: "Paste your API key for AI-assisted setup (Enter to skip)",
  });

  if (isCancel(pastedKey)) throw pastedKey;

  if (pastedKey && pastedKey.trim().length > 0) {
    const trimmed = pastedKey.trim();
    if (!isValidAnthropicKey(trimmed)) {
      p.log.error(
        "Invalid API key format — expected 'sk-ant-...' prefix. Skipping AI setup.",
      );
      return null;
    }
    // Set for this process only — never stored to disk
    process.env["ANTHROPIC_API_KEY"] = trimmed;
    p.log.success("Key accepted — used for this session only, not stored.");
    p.log.info(
      "For future compiles, add to your shell profile:\n  echo 'export ANTHROPIC_API_KEY=sk-ant-...' >> ~/.zshrc",
    );
    return { provider: "anthropic", apiKey: trimmed };
  }

  return null;
}

async function collectVertexCredentials(): Promise<InitAIConfig | null> {
  const projectId = await promptText(
    "Google Cloud project ID?",
    "my-gcp-project",
  );

  if (!isValidGcpProjectId(projectId)) {
    p.log.error(
      "Invalid project ID — must be 6-30 chars, lowercase alphanumeric + hyphens, start with letter.",
    );
    return null;
  }

  const region = await promptText("Region?", "us-east5");

  // Check for existing env vars
  const hasProjectEnv = !!process.env["ANTHROPIC_VERTEX_PROJECT_ID"];
  const hasRegionEnv = !!process.env["CLOUD_ML_REGION"];

  if (hasProjectEnv && hasRegionEnv) {
    p.log.success("Found Vertex credentials — AI-assisted setup enabled");
    return { provider: "vertex", projectId, region };
  }

  p.log.warning("Vertex credentials not found in environment.");
  p.log.info(
    `Set these in another terminal and press Enter when ready:
  export ANTHROPIC_VERTEX_PROJECT_ID=${projectId}
  export CLOUD_ML_REGION=${region}
  gcloud auth application-default login`,
  );

  const ready = await p.confirm({
    message: "Press Enter when ready, or select No to skip AI-assisted setup",
    initialValue: false,
  });

  if (isCancel(ready)) throw ready;

  if (ready) {
    return { provider: "vertex", projectId, region };
  }

  // Still return config shape for writing to config file, but null for AI
  // The projectId/region will be written to config via scaffoldProject
  return null;
}

// ─── Template-only init ────────────────────────────────────────

async function runTemplateInit(
  projectName: string,
  cwd: string,
  force: boolean,
  components: readonly ComponentName[] = DEFAULT_SELECTED,
): Promise<void> {
  await scaffoldProject({
    cwd,
    projectName,
    force,
    components: [...components],
    provider: "anthropic",
    aiConfig: null,
    description: undefined,
    designPrompt: null,
    colorsYaml: null,
  });

  console.log(`Initialized ${projectName}`);
  console.log("");
  console.log("Created:");
  console.log(`  ${CONFIG_FILE}`);
  console.log(
    "  stitch/tokens/    (colors, spacing, typography, borders, shadows, motion)",
  );
  const componentNames = components.map((c) => c.toLowerCase());
  console.log(`  stitch/components/ (${componentNames.join(", ")})`);
  console.log(
    "  stitch/prompt.md  (design prompt — edit to match your brand voice)",
  );
  console.log("");
  console.log("Next steps:");
  console.log(
    "  1. Set ANTHROPIC_API_KEY (or configure ai.provider in config)",
  );
  console.log(
    "  2. Edit stitch/prompt.md and token values to match your brand",
  );
  console.log("  3. Run: stitch compile --target react");
  console.log("  4. View: cd dist && bun install && bun storybook");
}

// ─── Scaffold logic ────────────────────────────────────────────

interface ScaffoldOptions {
  cwd: string;
  projectName: string;
  force: boolean;
  components: ComponentName[];
  provider: "anthropic" | "vertex";
  aiConfig: InitAIConfig | null;
  description: string | undefined;
  designPrompt: string | null;
  colorsYaml: string | null;
}

/** Resolve path within root and reject traversal attempts */
function safePath(root: string, relativePath: string): string {
  if (relativePath.includes("..") || relativePath.startsWith("/")) {
    throw new Error(`path traversal blocked: ${relativePath}`);
  }
  const full = resolve(root, relativePath);
  if (!full.startsWith(resolve(root) + "/") && full !== resolve(root)) {
    throw new Error(`path escapes project root: ${relativePath}`);
  }
  return full;
}

async function scaffoldProject(opts: ScaffoldOptions): Promise<void> {
  const { cwd, projectName, force } = opts;

  // Create directories
  const dirs = ["stitch/tokens", "stitch/components"];
  for (const dir of dirs) {
    await mkdir(safePath(cwd, dir), { recursive: true });
  }

  // Write config
  await writeFile(safePath(cwd, CONFIG_FILE), buildConfig(opts), "utf-8");

  // Write tokens
  const tokens: [string, string][] = [
    ["stitch/tokens/colors.yaml", opts.colorsYaml ?? COLORS_YAML],
    ["stitch/tokens/spacing.yaml", SPACING_YAML],
    ["stitch/tokens/typography.yaml", TYPOGRAPHY_YAML],
    ["stitch/tokens/borders.yaml", BORDERS_YAML],
    ["stitch/tokens/shadows.yaml", SHADOWS_YAML],
    ["stitch/tokens/motion.yaml", MOTION_YAML],
  ];

  for (const [path, content] of tokens) {
    const fullPath = safePath(cwd, path);
    if (!existsSync(fullPath) || force) {
      await writeFile(fullPath, content, "utf-8");
    }
  }

  // Write components
  for (const name of opts.components) {
    const path = `stitch/components/${name.toLowerCase()}.yaml`;
    const fullPath = safePath(cwd, path);
    if (!existsSync(fullPath) || force) {
      await writeFile(fullPath, getComponentTemplate(name), "utf-8");
    }
  }

  // Write design prompt
  const promptPath = safePath(cwd, "stitch/prompt.md");
  if (!existsSync(promptPath) || force) {
    const promptContent =
      opts.designPrompt ?? designPromptTemplate(projectName);
    await writeFile(promptPath, promptContent, "utf-8");
  }
}

function buildConfig(opts: ScaffoldOptions): string {
  const { projectName, provider, description } = opts;

  let config = `name: ${projectName}
version: 0.1.0
`;

  if (description) {
    // Indent multiline descriptions
    const lines = description.trim().split("\n");
    if (lines.length === 1) {
      config += `description: "${lines[0]}"\n`;
    } else {
      config += `description: |\n`;
      for (const line of lines) {
        config += `  ${line}\n`;
      }
    }
  }

  config += `
prompt: stitch/prompt.md

targets:
  react:
    output: dist/react/
    options:
      styling: cva+tailwind
      typescript: strict
      storybook: true

ai:
  provider: ${provider}
  model: claude-sonnet-4-6
`;

  if (provider === "vertex" && opts.aiConfig) {
    config += `  region: ${opts.aiConfig.region}\n`;
    config += `  project: ${opts.aiConfig.projectId}\n`;
  }

  return config;
}

// ─── Helpers ───────────────────────────────────────────────────

function isCancel(value: unknown): value is symbol {
  return p.isCancel(value);
}

async function promptText(
  message: string,
  placeholder: string,
): Promise<string> {
  const value = await p.text({ message, placeholder });
  if (isCancel(value)) throw value;
  return value || placeholder;
}
