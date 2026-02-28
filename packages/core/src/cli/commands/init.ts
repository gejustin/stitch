/**
 * init.ts — Scaffold a new Stitch design system.
 *
 * Creates config, token specs, design prompt, and starter components.
 * Non-interactive — sensible defaults, customize after.
 */

import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { basename, join } from "node:path";
import type { Command } from "commander";

const CONFIG_FILE = "stitch.config.yaml";

export function registerInitCommand(program: Command): void {
  program
    .command("init [name]")
    .description("Scaffold a new Stitch design system")
    .option("--force", "overwrite existing files")
    .action(async (name: string | undefined, opts) => {
      try {
        const cwd = process.cwd();
        const projectName = name ?? basename(cwd);

        if (existsSync(join(cwd, CONFIG_FILE)) && !opts.force) {
          console.error(
            `${CONFIG_FILE} already exists. Use --force to overwrite.`,
          );
          process.exit(1);
        }

        // Create directories
        const dirs = ["stitch/tokens", "stitch/components"];
        for (const dir of dirs) {
          await mkdir(join(cwd, dir), { recursive: true });
        }

        // Write config
        await writeFile(
          join(cwd, CONFIG_FILE),
          configTemplate(projectName),
          "utf-8",
        );

        // Write starter tokens
        const tokens: [string, string][] = [
          ["stitch/tokens/colors.yaml", COLORS_YAML],
          ["stitch/tokens/spacing.yaml", SPACING_YAML],
          ["stitch/tokens/typography.yaml", TYPOGRAPHY_YAML],
          ["stitch/tokens/borders.yaml", BORDERS_YAML],
          ["stitch/tokens/shadows.yaml", SHADOWS_YAML],
          ["stitch/tokens/motion.yaml", MOTION_YAML],
        ];

        for (const [path, content] of tokens) {
          const fullPath = join(cwd, path);
          if (!existsSync(fullPath) || opts.force) {
            await writeFile(fullPath, content, "utf-8");
          }
        }

        // Write starter components
        const components: [string, string][] = [
          ["stitch/components/button.yaml", BUTTON_YAML],
          ["stitch/components/badge.yaml", BADGE_YAML],
          ["stitch/components/card.yaml", CARD_YAML],
          ["stitch/components/input.yaml", INPUT_YAML],
        ];

        for (const [path, content] of components) {
          const fullPath = join(cwd, path);
          if (!existsSync(fullPath) || opts.force) {
            await writeFile(fullPath, content, "utf-8");
          }
        }

        // Write design prompt
        const promptPath = join(cwd, "stitch/prompt.md");
        if (!existsSync(promptPath) || opts.force) {
          await writeFile(
            promptPath,
            designPromptTemplate(projectName),
            "utf-8",
          );
        }

        const componentNames = components.map(([p]) =>
          p.split("/").pop()!.replace(".yaml", ""),
        );

        console.log(`Initialized ${projectName}`);
        console.log("");
        console.log("Created:");
        console.log(`  ${CONFIG_FILE}`);
        console.log(
          "  stitch/tokens/    (colors, spacing, typography, borders, shadows, motion)",
        );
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
      } catch (err) {
        console.error(err instanceof Error ? err.message : String(err));
        process.exit(1);
      }
    });
}

// ─── Templates ────────────────────────────────────────────────

function configTemplate(name: string): string {
  return `name: ${name}
version: 0.1.0

prompt: stitch/prompt.md

targets:
  react:
    output: dist/react/
    options:
      styling: cva+tailwind
      typescript: strict
      storybook: true
`;
}

function designPromptTemplate(name: string): string {
  return `# ${name}

## Aesthetic

Clean, modern, professional. Light theme by default. Rounded corners, subtle shadows, clear hierarchy.

## Token System

All components use semantic design tokens via CSS custom properties and Tailwind theme values.
Reference tokens by their semantic names, never raw values:

- **Colors**: \`primary\`, \`primary-hover\`, \`destructive\`, \`surface\`, \`surface-elevated\`, \`border\`, \`foreground\`, \`muted-foreground\`
- **Spacing**: \`xs\` through \`3xl\` (4px base scale)
- **Typography**: \`display\`, \`heading\`, \`body\`, \`label\`, \`code\` (composite tokens with family, size, weight, line-height)
- **Borders**: \`radius\`, \`radius-card\`, \`radius-input\`, \`radius-pill\`, \`width\`, \`width-focus\`
- **Shadows**: \`element\`, \`dropdown\`, \`button-glow\`, \`focus\`
- **Motion**: \`hover\`, \`toggle\`, \`lift\`, \`easing\`

## Component Guidelines

- Use \`cva\` (class-variance-authority) for variant management
- Import \`cn\` from \`../../lib/utils\` for class merging
- Export both the component function and its variants
- Use \`React.ComponentProps<"element">\` for base HTML props
- All interactive elements must have focus-visible styles
- Transitions use the motion tokens for consistent feel
- Prefer Tailwind utility classes that reference theme tokens over raw values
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

const BADGE_YAML = `name: Badge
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

const CARD_YAML = `name: Card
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

const INPUT_YAML = `name: Input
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

const BUTTON_YAML = `name: Button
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
