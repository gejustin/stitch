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
import { ExitCode } from "../exit-codes.js";
import {
  generateColorTokens,
  generateDesignPrompt,
} from "../../ai/init-gen.js";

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
  const map: Record<ComponentName, () => string> = {
    Button: () => BUTTON_YAML_TEMPLATE,
    Badge: () => BADGE_YAML_TEMPLATE,
    Card: () => CARD_YAML_TEMPLATE,
    Input: () => INPUT_YAML_TEMPLATE,
    Tabs: () => TABS_YAML_TEMPLATE,
    Alert: () => ALERT_YAML_TEMPLATE,
  };
  return map[name]();
}

// ─── Command registration ──────────────────────────────────────

export function registerInitCommand(program: Command): void {
  program
    .command("init [name]")
    .description("Scaffold a new Stitch design system")
    .option("-f, --force", "overwrite existing files")
    .option("--no-interactive", "skip interactive prompts, use templates only")
    .action(async (name: string | undefined, opts) => {
      try {
        const cwd = process.cwd();

        if (existsSync(join(cwd, CONFIG_FILE)) && !opts.force) {
          console.error(
            `${CONFIG_FILE} already exists. Use --force to overwrite.`,
          );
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
    });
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

// ─── Templates ─────────────────────────────────────────────────

function designPromptTemplate(name: string): string {
  return `# ${name}

{TODO: One sentence describing your design system's visual philosophy.}

## Visual Identity

- **Surface model.** {TODO: How do backgrounds layer? Dark-to-light or light-with-shadows?}
- **Accent usage.** {TODO: When is the primary color used at full vs. muted opacity?}
- **Signal colors.** {TODO: How are success/warning/error colors applied? Translucent or solid?}
- **Text hierarchy.** {TODO: Which text color tier for headings vs. body vs. secondary?}

## Typography

{TODO: Font pairings, weight rules, letter-spacing conventions.}

## Interaction Signatures

- **Hover.** {TODO: What happens on hover? Shadow, glow, background fill, border change?}
- **Press.** {TODO: Active/pressed state feedback.}
- **Focus.** {TODO: Focus ring style using token names.}
- **Transitions.** {TODO: Speed tiers and easing curve.}

## Component Conventions

- **Border radius tiers.** {TODO: When to use each radius token.}
- **Borders.** {TODO: Width, style, color sourcing.}
- **Density.** {TODO: Spacing philosophy — tight, comfortable, generous?}
`;
}

const COLORS_YAML = `colors:
  primitive:
    gray-50: "#FAFAFA"
    gray-100: "#F5F5F5"
    gray-200: "#E5E5E5"
    gray-300: "#D4D4D4"
    gray-400: "#A3A3A3"
    gray-500: "#737373"
    gray-600: "#525252"
    gray-700: "#404040"
    gray-800: "#262626"
    gray-900: "#171717"
    gray-950: "#0A0A0A"
    blue-500: "#3B82F6"
    blue-600: "#2563EB"
    red-500: "#EF4444"
    red-600: "#DC2626"
    green-500: "#22C55E"
    amber-500: "#F59E0B"
    sky-500: "#0EA5E9"

  semantic:
    background: "{colors.primitive.gray-50}"
    foreground: "{colors.primitive.gray-900}"
    heading: "{colors.primitive.gray-950}"
    muted-foreground: "{colors.primitive.gray-500}"
    secondary-foreground: "{colors.primitive.gray-600}"
    primary: "{colors.primitive.blue-500}"
    primary-hover: "{colors.primitive.blue-600}"
    destructive: "{colors.primitive.red-500}"
    warning: "{colors.primitive.amber-500}"
    success: "{colors.primitive.green-500}"
    info: "{colors.primitive.sky-500}"
    surface: "{colors.primitive.gray-50}"
    surface-elevated: "{colors.primitive.gray-100}"
    surface-hover: "{colors.primitive.gray-200}"
    border: "{colors.primitive.gray-200}"
    border-subtle: "{colors.primitive.gray-100}"
`;

const SPACING_YAML = `spacing:
  primitive:
    px: "1px"
    0.5: "0.125rem"
    1: "0.25rem"
    2: "0.5rem"
    3: "0.75rem"
    4: "1rem"
    5: "1.25rem"
    6: "1.5rem"
    8: "2rem"
    10: "2.5rem"
    12: "3rem"
    16: "4rem"

  semantic:
    xs: "{spacing.primitive.1}"
    sm: "{spacing.primitive.2}"
    md: "{spacing.primitive.4}"
    lg: "{spacing.primitive.6}"
    xl: "{spacing.primitive.8}"
    2xl: "{spacing.primitive.12}"
    3xl: "{spacing.primitive.16}"
`;

const TYPOGRAPHY_YAML = `typography:
  primitive:
    sans: "Inter, system-ui, sans-serif"
    mono: "JetBrains Mono, monospace"
    size-xs: "0.75rem"
    size-sm: "0.875rem"
    size-base: "1rem"
    size-lg: "1.125rem"
    size-xl: "1.25rem"
    size-2xl: "1.5rem"
    size-3xl: "2rem"
    size-4xl: "2.5rem"

  semantic:
    display:
      family: "{typography.primitive.sans}"
      size: "{typography.primitive.size-4xl}"
      weight: 700
      line-height: 1.1
      letter-spacing: "-0.02em"
    heading:
      family: "{typography.primitive.sans}"
      size: "{typography.primitive.size-2xl}"
      weight: 600
      line-height: 1.25
      letter-spacing: "-0.01em"
    body:
      family: "{typography.primitive.sans}"
      size: "{typography.primitive.size-base}"
      weight: 400
      line-height: 1.6
    label:
      family: "{typography.primitive.sans}"
      size: "{typography.primitive.size-sm}"
      weight: 500
      line-height: 1.4
    code:
      family: "{typography.primitive.mono}"
      size: "{typography.primitive.size-sm}"
      weight: 400
      line-height: 1.6
`;

const BORDERS_YAML = `borders:
  primitive:
    thin: "1px"
    medium: "2px"
    radius-sm: "4px"
    radius-md: "8px"
    radius-lg: "12px"
    radius-xl: "16px"
    radius-full: "9999px"

  semantic:
    width: "{borders.primitive.thin}"
    width-focus: "{borders.primitive.medium}"
    radius: "{borders.primitive.radius-md}"
    radius-card: "{borders.primitive.radius-lg}"
    radius-input: "{borders.primitive.radius-md}"
    radius-pill: "{borders.primitive.radius-full}"
`;

const SHADOWS_YAML = `shadows:
  primitive:
    sm: "0 1px 2px rgba(0,0,0,0.05)"
    md: "0 4px 6px rgba(0,0,0,0.07)"
    lg: "0 10px 15px rgba(0,0,0,0.1)"
    ring: "0 0 0 2px"

  semantic:
    element: "{shadows.primitive.sm}"
    dropdown: "{shadows.primitive.lg}"
    button-glow: "{shadows.primitive.md}"
    focus: "{shadows.primitive.ring}"
`;

const MOTION_YAML = `motion:
  primitive:
    fast: "150ms"
    normal: "200ms"
    slow: "300ms"
    ease-out: "cubic-bezier(0.16, 1, 0.3, 1)"
    ease-in-out: "cubic-bezier(0.45, 0, 0.55, 1)"

  semantic:
    hover: "{motion.primitive.fast}"
    toggle: "{motion.primitive.normal}"
    lift: "{motion.primitive.slow}"
    easing: "{motion.primitive.ease-out}"
`;

// ─── Component YAML Templates ──────────────────────────────────

const BUTTON_YAML_TEMPLATE = `name: Button
description: >
  Primary interactive element for actions and commands. Supports visual variants
  for action hierarchy, three sizes, icon slot, and loading state.

category: Actions

tokens:
  uses:
    - colors.primary
    - colors.primary-hover
    - colors.destructive
    - colors.foreground
    - colors.muted-foreground
    - colors.surface-elevated
    - colors.surface-hover
    - colors.border
    - spacing.sm
    - spacing.md
    - borders.radius
    - shadows.focus
    - motion.hover

variants:
  primary: "Solid primary background, white text."
  secondary: "Elevated surface background with border."
  outline: "Transparent background, primary text, border."
  ghost: "Transparent background, no border. Background fills on hover."
  destructive: "Destructive color background, white text."

sizes:
  sm: "Compact — smaller padding and font."
  md: "Default — standard padding and font."
  lg: "Prominent — larger padding and font."

behavior:
  - "Loading state replaces content with a spinner, maintains button width"
  - "Disabled state at reduced opacity with pointer-events none"
  - "Inline-flex display with center alignment and gap between icon and text"

slots:
  icon:
    description: "Icon element rendered before text content"
    position: leading

accessibility:
  touch-target: "Minimum 44px touch target"
  contrast: "4.5:1 text contrast on all variant backgrounds"
  keyboard: "Enter and Space trigger click. Focus-visible shows focus ring."
  aria: "Uses native button element. Loading state adds aria-busy."
`;

const BADGE_YAML_TEMPLATE = `name: Badge
description: >
  Small label for status, categories, or counts. Supports color variants
  and optional dismiss action.

category: Data Display

tokens:
  uses:
    - colors.primary
    - colors.destructive
    - colors.warning
    - colors.success
    - colors.foreground
    - colors.muted-foreground
    - colors.surface-elevated
    - colors.border
    - spacing.xs
    - spacing.sm
    - borders.radius-pill

variants:
  default: "Subtle surface background with border."
  primary: "Primary color background, white text."
  destructive: "Destructive color background, white text."
  warning: "Warning color background."
  success: "Success color background."
  outline: "Transparent background with border."

sizes: {}

behavior:
  - "Inline-flex display, vertically centered"
  - "Truncates text with ellipsis when content overflows"

accessibility:
  contrast: "4.5:1 text contrast on all variant backgrounds"
`;

const CARD_YAML_TEMPLATE = `name: Card
description: >
  Container for grouping related content. Supports header, body, and footer
  sections via compound composition.

category: Layout

tokens:
  uses:
    - colors.background
    - colors.foreground
    - colors.heading
    - colors.muted-foreground
    - colors.border
    - colors.surface
    - colors.surface-elevated
    - spacing.md
    - spacing.lg
    - borders.radius-card
    - shadows.element

variants:
  default: "Surface background with subtle shadow and border."
  outlined: "Transparent background with border only."
  elevated: "Elevated surface with larger shadow, no border."

sizes:
  sm: "Compact padding."
  md: "Default padding."
  lg: "Spacious padding."

composition:
  structure: "Card > CardHeader + CardContent + CardFooter"
  components:
    uses: []
  state: {}

behavior:
  - "Overflow hidden to clip child content at border radius"
  - "CardHeader, CardContent, CardFooter are optional — use any combination"

accessibility:
  aria: "Use semantic HTML (article or section) when card represents a standalone unit"
`;

const INPUT_YAML_TEMPLATE = `name: Input
description: >
  Text input field with label, optional description, and error state.
  Supports leading/trailing icon slots.

category: Forms

tokens:
  uses:
    - colors.foreground
    - colors.muted-foreground
    - colors.border
    - colors.border-subtle
    - colors.primary
    - colors.destructive
    - colors.surface
    - colors.surface-elevated
    - spacing.sm
    - spacing.md
    - borders.radius-input
    - borders.width
    - borders.width-focus
    - shadows.focus
    - motion.hover

variants: {}

sizes:
  sm: "Compact height and font."
  md: "Default height and font."
  lg: "Taller height and larger font."

behavior:
  - "Border color changes to primary on focus"
  - "Error state shows destructive border color and error message below"
  - "Disabled state at reduced opacity"
  - "Placeholder text uses muted-foreground color"

slots:
  leading:
    description: "Icon or prefix element inside the input, before text"
    position: leading
  trailing:
    description: "Icon or suffix element inside the input, after text"
    position: trailing

accessibility:
  keyboard: "Tab to focus, standard text input keyboard interactions"
  aria: "Associates label via htmlFor/id. Error message linked with aria-describedby."
  contrast: "4.5:1 for input text, 3:1 for placeholder"
`;

const TABS_YAML_TEMPLATE = `name: Tabs
description: >
  Navigation between related content panels. Two visual styles: underline
  (minimal with indicator line) and pill/segmented (contained with
  elevated active state). Controlled or uncontrolled.

category: Navigation

tokens:
  uses:
    - colors.primary
    - colors.foreground
    - colors.heading
    - colors.muted-foreground
    - colors.surface
    - colors.surface-elevated
    - colors.border
    - colors.border-subtle
    - borders.radius
    - borders.radius-pill
    - shadows.element
    - motion.toggle

variants:
  underline: "Bottom border line on tab list. Active tab has 2px primary bottom border. Text goes from muted to heading color."
  pill: "Dark pill container background. Active tab gets elevated surface background with subtle shadow. Rounded segments."

sizes:
  sm: "Tab text 13px, padding 6px 12px."
  md: "Tab text 14px, padding 8px 16px."

behavior:
  - "TabList: flex container with gap-0 for pill, gap-4 for underline"
  - "Underline: TabList has 1px bottom border. Active indicator is 2px absolute bottom in primary color."
  - "Pill: TabList has surface background, padding 4px, border-radius-pill"
  - "Pill active: elevated background, element shadow, radius-pill"
  - "Transition on color, background, border with motion.toggle timing"
  - "TabPanel renders below TabList with padding-top 16px"
  - "Supports value/onValueChange (controlled) or defaultValue (uncontrolled)"

composition:
  structure: "Tabs > TabList > Tab* + TabPanel*"
  components:
    uses:
      - TabList
      - Tab
      - TabPanel
  state:
    activeTab:
      type: string
      initial: ""
      description: "Currently active tab value"

accessibility:
  keyboard: "Arrow keys navigate between tabs. Home/End jump to first/last. Enter/Space activate."
  aria: "TabList has role=tablist. Tab has role=tab with aria-selected. TabPanel has role=tabpanel with aria-labelledby."
`;

const ALERT_YAML_TEMPLATE = `name: Alert
description: >
  Contextual message for system feedback. Uses translucent signal-color
  backgrounds with matching borders and icons. Supports title, description,
  and dismissible close button.

category: Feedback

tokens:
  uses:
    - colors.primary
    - colors.destructive
    - colors.warning
    - colors.success
    - colors.info
    - colors.foreground
    - colors.heading
    - colors.muted-foreground
    - colors.border
    - borders.radius
    - motion.hover

variants:
  info: "Translucent blue background, blue border, blue icon and title."
  success: "Translucent green background, green border, green icon and title."
  warning: "Translucent amber background, amber border, amber icon and title."
  error: "Translucent red background, red border, red icon and title."

sizes: {}

behavior:
  - "Rounded rectangle with border-radius token"
  - "Padding 16px"
  - "Flex layout: icon (20px, variant color) + content (flex-1) + optional close button"
  - "Title: weight 600, variant signal color"
  - "Description: weight 400, foreground color, margin-top 4px"
  - "Close button: muted-foreground, hover to foreground"
  - "Optional onDismiss prop controls close button visibility"
  - "Each variant provides a default icon (info circle, check circle, warning triangle, x circle)"

slots:
  icon:
    description: "Custom icon overriding the default variant icon"
    position: leading

accessibility:
  contrast: "4.5:1 text on translucent backgrounds"
  keyboard: "Close button focusable, activated by Enter/Space"
  aria: "role=alert for error/warning, role=status for info/success. Close button has aria-label."
`;
