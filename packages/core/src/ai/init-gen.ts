/**
 * init-gen.ts — AI generation for interactive init.
 *
 * Lightweight Anthropic SDK calls for design prompt + color token generation.
 * Isolated from the main AI service (no streaming, no retry loop, no validation gate).
 */

import Anthropic from "@anthropic-ai/sdk";
import AnthropicVertex from "@anthropic-ai/vertex-sdk";
import { parse as parseYaml } from "yaml";

// ─── Config ────────────────────────────────────────────────────

export interface InitAIConfig {
  provider: "anthropic" | "vertex";
  apiKey?: string;
  projectId?: string;
  region?: string;
}

// ─── Result types ──────────────────────────────────────────────

export interface InitGenResult {
  prompt: string;
  components: string[];
}

// ─── Required semantic color names ─────────────────────────────

const REQUIRED_SEMANTIC_COLORS = [
  "background",
  "foreground",
  "heading",
  "muted-foreground",
  "secondary-foreground",
  "primary",
  "primary-hover",
  "destructive",
  "warning",
  "success",
  "info",
  "surface",
  "surface-elevated",
  "surface-hover",
  "border",
  "border-subtle",
] as const;

// ─── Client factory ────────────────────────────────────────────

interface MessageClient {
  messages: {
    create(body: {
      model: string;
      max_tokens: number;
      system: string;
      messages: Array<{ role: "user"; content: string }>;
    }): Promise<{
      content: Array<{ type: string; text?: string }>;
    }>;
  };
}

export function createClient(config: InitAIConfig): MessageClient {
  if (config.provider === "vertex") {
    return new AnthropicVertex({
      projectId: config.projectId!,
      region: config.region!,
    }) as unknown as MessageClient;
  }
  return new Anthropic({
    apiKey: config.apiKey,
  }) as unknown as MessageClient;
}

// ─── Design prompt + component recommendations ─────────────────

const DESIGN_PROMPT_SYSTEM = `You are a design system architect. You will:
1. Generate a design prompt document in Markdown
2. Recommend which starter components are most relevant

DESIGN PROMPT — exactly these 4 sections:

# {System Name}
{One sentence: design philosophy. Not adjectives — a specific point of view.}

## Visual Identity
Surface model (how backgrounds layer), accent usage (primary color role, hover direction),
signal color rules (how success/warning/error are applied, opacity rules), text hierarchy.

## Typography
Font pairings, weight rules, letter-spacing conventions, when to use mono.
Non-tokenized details only — token values are injected separately.

## Interaction Signatures
THE MOST IMPORTANT SECTION. Hover, press, focus, input focus, transition recipes.
These are what make components feel like they belong to the same system.
Include CSS recipe fragments for distinctive effects (using token names, not hex).

## Component Conventions
Radius tiers (when to use each), border rules, density/spacing philosophy.
System-wide conventions only — NOT per-component or per-variant specs.

Constraints:
- Every bullet must contain a visual or behavioral constraint. No adjectives without rules.
- Do NOT list token names. Resolved tokens are injected separately by the system.
- Do NOT include code patterns, framework instructions, or import paths.
- 200-400 words total. Dense and prescriptive.

COMPONENT RECOMMENDATIONS — from this list ONLY:
Button, Badge, Card, Input, Tabs, Alert

Return JSON with two fields:
{ "prompt": "...markdown...", "components": ["Button", "Card", ...] }

Output ONLY valid JSON. No markdown fences.`;

export async function generateDesignPrompt(
  config: InitAIConfig,
  description: string,
  projectName: string,
  availableComponents: string[],
): Promise<InitGenResult> {
  const client = createClient(config);

  const userMessage = `Project: ${projectName}
Available components: ${availableComponents.join(", ")}

Design system description:
${description}`;

  const response = await client.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 4096,
    system: DESIGN_PROMPT_SYSTEM,
    messages: [{ role: "user", content: userMessage }],
  });

  const text = response.content
    .filter((b) => b.type === "text")
    .map((b) => b.text)
    .join("");

  const parsed = JSON.parse(text) as { prompt: string; components: string[] };

  // Validate components are from available list
  const validComponents = parsed.components.filter((c) =>
    availableComponents.includes(c),
  );

  return {
    prompt: parsed.prompt,
    components:
      validComponents.length > 0
        ? validComponents
        : ["Button", "Badge", "Card", "Input"],
  };
}

// ─── Color token generation ────────────────────────────────────

const COLOR_TOKEN_SYSTEM = `You are a design token specialist. Generate a YAML color token file.

Required structure:
colors:
  primitive:
    # 10-15 raw color values with descriptive kebab-case names
    # Include a gray scale (at least 50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950)
    # Include accent, signal (red, green, amber, blue), and any palette-specific colors
  semantic:
    # ALL of these semantic names are REQUIRED, each referencing a primitive:
    background, foreground, heading, muted-foreground, secondary-foreground,
    primary, primary-hover, destructive, warning, success, info,
    surface, surface-elevated, surface-hover, border, border-subtle

Use {colors.primitive.name} syntax for references.
Output ONLY valid YAML. No markdown fences. No explanation.`;

export async function generateColorTokens(
  config: InitAIConfig,
  description: string,
  palette: string,
): Promise<string | null> {
  const client = createClient(config);

  const userMessage = `Design system description:
${description}

Color palette description:
${palette}`;

  const response = await client.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 2048,
    system: COLOR_TOKEN_SYSTEM,
    messages: [{ role: "user", content: userMessage }],
  });

  const text = response.content
    .filter((b) => b.type === "text")
    .map((b) => b.text)
    .join("");

  return validateColorYaml(text);
}

// ─── Validation ────────────────────────────────────────────────

export function validateColorYaml(text: string): string | null {
  try {
    const parsed = parseYaml(text) as {
      colors?: { semantic?: Record<string, unknown> };
    };

    if (!parsed?.colors?.semantic) return null;

    const semantic = parsed.colors.semantic;
    const missing = REQUIRED_SEMANTIC_COLORS.filter(
      (name) => !(name in semantic),
    );

    if (missing.length > 0) return null;

    return text;
  } catch {
    return null;
  }
}
