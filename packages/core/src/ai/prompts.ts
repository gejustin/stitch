/**
 * prompts.ts — Prompt loading, system block construction, and user message building.
 * Reads YAML-frontmatter prompt templates, builds structured messages for the AI API.
 */

import { readFile } from "node:fs/promises";
import { hash } from "../core/hasher.js";
import type {
  DependencyInterface,
  ParsedComponent,
  PromptTemplate,
  ResolvedTokens,
  TargetConfig,
} from "../types.js";

// ─── Types ────────────────────────────────────────────────────

export interface SystemBlock {
  type: "text";
  text: string;
  cache_control?: { type: "ephemeral" };
}

// ─── loadPromptTemplate ───────────────────────────────────────

/** Read a prompt file, parse YAML frontmatter, extract markdown body + content hash. */
export async function loadPromptTemplate(
  templatePath: string,
): Promise<PromptTemplate> {
  const raw = await readFile(templatePath, "utf-8");
  const { frontmatter, content } = parseFrontmatter(raw);

  return {
    version: String(frontmatter["version"] ?? ""),
    target: String(frontmatter["target"] ?? ""),
    model: String(frontmatter["model"] ?? ""),
    content,
    contentHash: hash(content),
  };
}

/** Split raw file into YAML frontmatter object + markdown body. */
function parseFrontmatter(raw: string): {
  frontmatter: Record<string, string>;
  content: string;
} {
  const parts = raw.split("---");
  // parts[0] = empty (before first ---), parts[1] = YAML, parts[2+] = body
  if (parts.length < 3) {
    return { frontmatter: {}, content: raw.trim() };
  }

  const yamlBlock = parts[1];
  if (!yamlBlock) {
    return { frontmatter: {}, content: raw.trim() };
  }
  const frontmatter: Record<string, string> = {};
  for (const line of yamlBlock.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const colonIdx = trimmed.indexOf(":");
    if (colonIdx === -1) continue;
    const key = trimmed.slice(0, colonIdx).trim();
    let value = trimmed.slice(colonIdx + 1).trim();
    // Strip surrounding quotes
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    frontmatter[key] = value;
  }

  const content = parts.slice(2).join("---").trim();
  return { frontmatter, content };
}

// ─── buildSystemBlocks ────────────────────────────────────────

const ROLE_BLOCK = `You are generating React components for a design system.
React 19+, TypeScript strict, CVA + Tailwind v4, cn() utility.
No runtime dependencies beyond React, CVA, clsx, tailwind-merge.`;

const STORYBOOK_BLOCK = `## Storybook Story Generation

After the component code block, generate a SECOND \`\`\`tsx code block containing a CSF3 Storybook story file.

Rules:
- Import Meta and StoryObj from "@storybook/react" (type-only import for Meta, StoryObj)
- Import the component from the relative path (e.g. \`import { Button } from "./button"\`)
- Title format: "{Category}/{ComponentName}" — use the component's category if provided, otherwise infer (Forms, Layout, Feedback, Overlay, Navigation, Data Display, Actions)
- Export \`const meta = { ... } satisfies Meta<typeof Component>\` then \`export default meta\`
- Define \`type Story = StoryObj<typeof meta>\`
- Include: Default story, one story per variant (if any), one Sizes story showing all sizes (if any)
- For compound components (Dialog, Popover, Tooltip, Tabs, etc.): import all sub-components, use render functions with realistic composition, use \`defaultOpen\` for overlay components so they render visibly
- No \`@storybook/addon-*\` imports — just core CSF3
- Keep stories concise — minimal realistic content, not lorem ipsum
- Do NOT wrap stories in narrow containers (no max-w-sm, max-w-md). Use max-w-xl at minimum for block-level components, or omit width constraints entirely
- Avoid redeclaring functions or components that are already imported — if you import DropdownKeyframes, do not redeclare it`;

/** Build system blocks: role, design prompt (optional), template, tokens+theme, target config (cached). */
export function buildSystemBlocks(
  template: PromptTemplate,
  tokens: ResolvedTokens,
  themeBlock: string,
  targetConfig: TargetConfig,
  designPrompt?: string,
): SystemBlock[] {
  // Block 1: Role + Constraints
  const block1: SystemBlock = { type: "text", text: ROLE_BLOCK };

  const blocks: SystemBlock[] = [block1];

  // Block 2 (optional): Design system prompt
  if (designPrompt) {
    blocks.push({
      type: "text",
      text: `## Design System\n${designPrompt}`,
    });
  }

  // Block 3: Prompt template content
  blocks.push({ type: "text", text: template.content });

  // Block 4: Resolved tokens + @theme
  const tokenLines = formatTokens(tokens);
  blocks.push({
    type: "text",
    text: `## Resolved Tokens\n${tokenLines}\n\n## Theme\n${themeBlock}`,
  });

  // Block 5 (optional): Storybook story generation instructions
  if (targetConfig.options?.storybook) {
    blocks.push({ type: "text", text: STORYBOOK_BLOCK });
  }

  // Block 6: Target config (gets cache_control)
  const configLines = formatTargetConfig(targetConfig);
  blocks.push({
    type: "text",
    text: configLines,
    cache_control: { type: "ephemeral" },
  });

  return blocks;
}

/** Format resolved tokens as grouped key=value lines. */
function formatTokens(tokens: ResolvedTokens): string {
  const groups = new Map<string, string[]>();

  for (const [key, value] of Object.entries(tokens.flat)) {
    const dotIdx = key.indexOf(".");
    const category = dotIdx !== -1 ? key.slice(0, dotIdx) : "other";
    if (!groups.has(category)) groups.set(category, []);
    groups.get(category)?.push(`${key}=${value}`);
  }

  const lines: string[] = [];
  for (const [category, entries] of groups) {
    lines.push(`### ${category}`);
    for (const entry of entries) {
      lines.push(entry);
    }
  }
  return lines.join("\n");
}

/** Format target config as readable text. */
function formatTargetConfig(config: TargetConfig): string {
  const lines = ["## Target Configuration", `output: ${config.output}`];
  if (config.options) {
    if (config.options.styling)
      lines.push(`styling: ${config.options.styling}`);
    if (config.options.typescript)
      lines.push(`typescript: ${config.options.typescript}`);
  }
  return lines.join("\n");
}

// ─── buildUserMessage ─────────────────────────────────────────

/** Build per-component user message with spec, dependencies, and retry context. */
export function buildUserMessage(
  component: ParsedComponent,
  dependencies?: DependencyInterface[],
  retryContext?: { attempt: number; errors: string[] },
): string {
  const sections: string[] = [];

  // Component spec
  sections.push(`# ${component.name}`);
  sections.push(`${component.description}`);

  // Token references
  sections.push(`## Tokens\nUses: ${component.tokens.uses.join(", ")}`);

  // Variants
  if (component.variants) {
    const variantLines = Object.entries(component.variants)
      .map(([name, desc]) => `- **${name}**: ${desc}`)
      .join("\n");
    sections.push(`## Variants\n${variantLines}`);
  }

  // Sizes
  if (component.sizes) {
    const sizeLines = Object.entries(component.sizes)
      .map(([name, desc]) => `- **${name}**: ${desc}`)
      .join("\n");
    sections.push(`## Sizes\n${sizeLines}`);
  }

  // Defaults
  if (component.defaults) {
    const defaultLines = Object.entries(component.defaults)
      .map(([key, value]) => `- **${key}**: ${value}`)
      .join("\n");
    sections.push(`## Defaults\n${defaultLines}`);
  }

  // Behavior
  if (component.behavior?.length) {
    const behaviorLines = component.behavior.map((b) => `- ${b}`).join("\n");
    sections.push(`## Behavior\n${behaviorLines}`);
  }

  // Props
  if (component.props) {
    const propLines = Object.entries(component.props)
      .map(([name, def]) => {
        let line = `- **${name}** (\`${def.type}\`): ${def.description}`;
        if (def.default !== undefined)
          line += ` [default: \`${String(def.default)}\`]`;
        if (def.required) line += " [required]";
        return line;
      })
      .join("\n");
    sections.push(`## Props\n${propLines}`);
  }

  // Slots
  if (component.slots) {
    const slotLines = Object.entries(component.slots)
      .map(([name, def]) => {
        const parts = [`- **${name}**: ${def.description}`];
        if (def.position) parts[0] += ` (${def.position})`;
        if (def.required) parts[0] += " [required]";
        return parts[0];
      })
      .join("\n");
    sections.push(`## Slots\n${slotLines}`);
  }

  // Composition
  if (component.composition) {
    const comp = component.composition;
    const lines = [
      `Structure: ${comp.structure}`,
      `Components: ${comp.components.uses.join(", ")}`,
    ];
    if (comp.state) {
      const stateLines = Object.entries(comp.state)
        .map(([name, def]) => `- **${name}** (${def.type}): ${def.description}`)
        .join("\n");
      lines.push(`State:\n${stateLines}`);
    }
    sections.push(`## Composition\n${lines.join("\n")}`);
  }

  // Accessibility
  if (component.accessibility) {
    const a11y = component.accessibility;
    const lines: string[] = [];
    if (a11y.pattern) lines.push(`- WAI-ARIA pattern: **${a11y.pattern}**`);
    if (a11y["touch-target"])
      lines.push(`- Touch target: ${a11y["touch-target"]}`);
    if (a11y.contrast) lines.push(`- Contrast: ${a11y.contrast}`);
    if (a11y.keyboard) {
      const keyLines = Object.entries(a11y.keyboard)
        .map(([key, action]) => `  - **${key}**: ${action}`)
        .join("\n");
      lines.push(`- Keyboard:\n${keyLines}`);
    }
    if (a11y.aria) lines.push(`- ARIA: ${a11y.aria}`);
    sections.push(`## Accessibility\n${lines.join("\n")}`);
  }

  // Dependency interfaces
  if (dependencies?.length) {
    const depLines = dependencies
      .map(
        (dep) =>
          `### ${dep.componentName}\n\`\`\`typescript\n${dep.propsInterface}\n\`\`\``,
      )
      .join("\n\n");
    sections.push(`## Dependency Interfaces\n${depLines}`);
  }

  // Retry context
  if (retryContext && retryContext.attempt > 1) {
    const errorLines = retryContext.errors.map((e) => `- ${e}`).join("\n");
    sections.push(
      `## Previous Errors (MUST FIX)\n${errorLines}\nThis is attempt ${retryContext.attempt} of 3. Fix ALL errors listed above.`,
    );
  }

  return sections.join("\n\n");
}
