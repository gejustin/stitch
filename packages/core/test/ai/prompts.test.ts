import { describe, expect, test } from "bun:test";
import { join } from "node:path";
import {
  buildSystemBlocks,
  buildUserMessage,
  loadPromptTemplate,
} from "../../src/ai/prompts";
import { hash } from "../../src/core/hasher";
import type {
  DependencyInterface,
  ParsedComponent,
  ResolvedTokens,
  TargetConfig,
} from "../../src/types";

const REACT_PROMPT = join(import.meta.dir, "../../prompts/react.md");

// ── Fixtures ──────────────────────────────────────────────────

const minimalComponent: ParsedComponent = {
  name: "Badge",
  description: "Status indicator label",
  tokens: { uses: ["colors.primary", "spacing.xs"] },
  specHash: "abc123",
  sourcePath: "/specs/badge.yaml",
};

const fullComponent: ParsedComponent = {
  name: "Combobox",
  description: "Searchable select with autocomplete",
  tokens: { uses: ["colors.primary", "colors.border", "spacing.md"] },
  variants: {
    default: "Single selection",
    multi: "Multiple selection with tags",
  },
  sizes: { sm: "Compact", md: "Default", lg: "Large touch target" },
  behavior: [
    "Type to filter options",
    "Arrow keys navigate list",
    "Enter selects focused option",
  ],
  slots: {
    trigger: { required: true, description: "The trigger button" },
    icon: { position: "leading", description: "Leading icon" },
  },
  composition: {
    structure: "Root > Trigger + Popover > List > Item",
    components: { uses: ["Input", "Tag"] },
    state: {
      open: {
        type: "boolean",
        initial: false,
        description: "Dropdown visibility",
      },
      query: { type: "string", initial: "", description: "Search filter text" },
    },
  },
  accessibility: {
    "touch-target": "44x44",
    contrast: "4.5:1",
    keyboard: {
      "Enter/Space": "Select option",
      Escape: "Close dropdown",
      Tab: "Exit component",
    },
    pattern: "Combobox",
    aria: "role=combobox, aria-expanded, aria-activedescendant",
  },
  defaults: { variant: "default", size: "md" },
  props: {
    onSelect: {
      type: "(value: string) => void",
      description: "Selection callback",
    },
    placeholder: {
      type: "string",
      default: "Search...",
      description: "Placeholder text",
    },
  },
  specHash: "def456",
  sourcePath: "/specs/combobox.yaml",
};

const tokens: ResolvedTokens = {
  flat: {
    "colors.primary": "#3b82f6",
    "colors.border": "#e5e7eb",
    "spacing.xs": "0.25rem",
    "spacing.md": "0.75rem",
  },
  references: {
    "colors.primary": "{colors.primitive.blue-500}",
  },
  hash: "tokenhash123",
};

const targetConfig: TargetConfig = {
  output: "dist/react/",
  options: { styling: "cva+tailwind", typescript: "strict" },
};

const themeBlock = `@theme {
  --color-primary: #3b82f6;
  --color-border: #e5e7eb;
  --spacing-xs: 0.25rem;
  --spacing-md: 0.75rem;
}`;

// ── loadPromptTemplate ────────────────────────────────────────

describe("loadPromptTemplate", () => {
  test("loads prompts/react.md successfully", async () => {
    const template = await loadPromptTemplate(REACT_PROMPT);
    expect(template).toBeDefined();
    expect(template.content).toBeTruthy();
  });

  test("extracts version, target, model from frontmatter", async () => {
    const template = await loadPromptTemplate(REACT_PROMPT);
    expect(template.version).toBe("1");
    expect(template.target).toBe("react");
    expect(template.model).toBe("claude-sonnet-4-6");
  });

  test("content is the markdown body (no frontmatter)", async () => {
    const template = await loadPromptTemplate(REACT_PROMPT);
    expect(template.content).not.toContain("---");
    expect(template.content).toContain("# React Component Generation");
  });

  test("contentHash is deterministic", async () => {
    const a = await loadPromptTemplate(REACT_PROMPT);
    const b = await loadPromptTemplate(REACT_PROMPT);
    expect(a.contentHash).toBe(b.contentHash);
  });

  test("contentHash matches hash of content", async () => {
    const template = await loadPromptTemplate(REACT_PROMPT);
    expect(template.contentHash).toBe(hash(template.content));
  });
});

// ── buildSystemBlocks ─────────────────────────────────────────

describe("buildSystemBlocks", () => {
  test("returns exactly 4 blocks", async () => {
    const template = await loadPromptTemplate(REACT_PROMPT);
    const blocks = buildSystemBlocks(
      template,
      tokens,
      themeBlock,
      targetConfig,
    );
    expect(blocks).toHaveLength(4);
  });

  test("all blocks have type 'text'", async () => {
    const template = await loadPromptTemplate(REACT_PROMPT);
    const blocks = buildSystemBlocks(
      template,
      tokens,
      themeBlock,
      targetConfig,
    );
    for (const block of blocks) {
      expect(block.type).toBe("text");
    }
  });

  test("block 1 contains role and constraints text", async () => {
    const template = await loadPromptTemplate(REACT_PROMPT);
    const blocks = buildSystemBlocks(
      template,
      tokens,
      themeBlock,
      targetConfig,
    );
    expect(blocks[0]!.text).toContain("generating React components");
    expect(blocks[0]!.text).toContain("CVA");
    expect(blocks[0]!.text).toContain("Tailwind v4");
    expect(blocks[0]!.text).toContain("No runtime dependencies");
  });

  test("block 2 contains template content", async () => {
    const template = await loadPromptTemplate(REACT_PROMPT);
    const blocks = buildSystemBlocks(
      template,
      tokens,
      themeBlock,
      targetConfig,
    );
    expect(blocks[1]!.text).toBe(template.content);
  });

  test("block 3 contains token values and theme block", async () => {
    const template = await loadPromptTemplate(REACT_PROMPT);
    const blocks = buildSystemBlocks(
      template,
      tokens,
      themeBlock,
      targetConfig,
    );
    expect(blocks[2]!.text).toContain("colors.primary=#3b82f6");
    expect(blocks[2]!.text).toContain("spacing.xs=0.25rem");
    expect(blocks[2]!.text).toContain("@theme");
    expect(blocks[2]!.text).toContain("--color-primary");
  });

  test("block 4 has cache_control: { type: 'ephemeral' }", async () => {
    const template = await loadPromptTemplate(REACT_PROMPT);
    const blocks = buildSystemBlocks(
      template,
      tokens,
      themeBlock,
      targetConfig,
    );
    expect(blocks[3]!.cache_control).toEqual({ type: "ephemeral" });
  });

  test("only block 4 has cache_control", async () => {
    const template = await loadPromptTemplate(REACT_PROMPT);
    const blocks = buildSystemBlocks(
      template,
      tokens,
      themeBlock,
      targetConfig,
    );
    expect(blocks[0]!.cache_control).toBeUndefined();
    expect(blocks[1]!.cache_control).toBeUndefined();
    expect(blocks[2]!.cache_control).toBeUndefined();
    expect(blocks[3]!.cache_control).toEqual({ type: "ephemeral" });
  });

  test("block 4 contains target config options", async () => {
    const template = await loadPromptTemplate(REACT_PROMPT);
    const blocks = buildSystemBlocks(
      template,
      tokens,
      themeBlock,
      targetConfig,
    );
    expect(blocks[3]!.text).toContain("cva+tailwind");
    expect(blocks[3]!.text).toContain("strict");
  });
});

// ── buildUserMessage ──────────────────────────────────────────

describe("buildUserMessage", () => {
  test("includes component name and description", () => {
    const msg = buildUserMessage(minimalComponent);
    expect(msg).toContain("Badge");
    expect(msg).toContain("Status indicator label");
  });

  test("includes token references", () => {
    const msg = buildUserMessage(minimalComponent);
    expect(msg).toContain("colors.primary");
    expect(msg).toContain("spacing.xs");
  });

  test("includes variants when present", () => {
    const msg = buildUserMessage(fullComponent);
    expect(msg).toContain("default");
    expect(msg).toContain("Single selection");
    expect(msg).toContain("multi");
    expect(msg).toContain("Multiple selection with tags");
  });

  test("includes sizes when present", () => {
    const msg = buildUserMessage(fullComponent);
    expect(msg).toContain("sm");
    expect(msg).toContain("Compact");
    expect(msg).toContain("lg");
    expect(msg).toContain("Large touch target");
  });

  test("includes behavior when present", () => {
    const msg = buildUserMessage(fullComponent);
    expect(msg).toContain("Type to filter options");
    expect(msg).toContain("Arrow keys navigate list");
  });

  test("includes slots when present", () => {
    const msg = buildUserMessage(fullComponent);
    expect(msg).toContain("trigger");
    expect(msg).toContain("The trigger button");
  });

  test("includes composition for compound components", () => {
    const msg = buildUserMessage(fullComponent);
    expect(msg).toContain("Root > Trigger + Popover > List > Item");
    expect(msg).toContain("Input");
    expect(msg).toContain("Tag");
  });

  test("includes accessibility when present", () => {
    const msg = buildUserMessage(fullComponent);
    expect(msg).toContain("44x44");
    expect(msg).toContain("role=combobox");
  });

  test("includes WAI-ARIA pattern", () => {
    const msg = buildUserMessage(fullComponent);
    expect(msg).toContain("WAI-ARIA pattern");
    expect(msg).toContain("**Combobox**");
  });

  test("serializes keyboard as key→action Record", () => {
    const msg = buildUserMessage(fullComponent);
    expect(msg).toContain("**Enter/Space**: Select option");
    expect(msg).toContain("**Escape**: Close dropdown");
    expect(msg).toContain("**Tab**: Exit component");
  });

  test("includes defaults when present", () => {
    const msg = buildUserMessage(fullComponent);
    expect(msg).toContain("## Defaults");
    expect(msg).toContain("**variant**: default");
    expect(msg).toContain("**size**: md");
  });

  test("includes props with types and defaults", () => {
    const msg = buildUserMessage(fullComponent);
    expect(msg).toContain("## Props");
    expect(msg).toContain("**onSelect** (`(value: string) => void`)");
    expect(msg).toContain("**placeholder** (`string`)");
    expect(msg).toContain("[default: `Search...`]");
  });

  test("includes dependency interfaces when provided", () => {
    const deps: DependencyInterface[] = [
      {
        componentName: "Input",
        propsInterface:
          "type InputProps = React.ComponentProps<'input'> & { variant?: 'default' | 'ghost' }",
        exportedNames: ["Input", "InputProps"],
      },
      {
        componentName: "Tag",
        propsInterface:
          "type TagProps = { label: string; onRemove?: () => void }",
        exportedNames: ["Tag", "TagProps"],
      },
    ];
    const msg = buildUserMessage(fullComponent, deps);
    expect(msg).toContain("Dependency Interfaces");
    expect(msg).toContain("Input");
    expect(msg).toContain("InputProps");
    expect(msg).toContain("Tag");
    expect(msg).toContain("TagProps");
  });

  test("includes retry context with all errors", () => {
    const msg = buildUserMessage(minimalComponent, undefined, {
      attempt: 3,
      errors: [
        "Missing variant 'destructive'",
        "Props type not exported",
        "cn() not imported",
      ],
    });
    expect(msg).toContain("Previous Errors");
    expect(msg).toContain("Missing variant 'destructive'");
    expect(msg).toContain("Props type not exported");
    expect(msg).toContain("cn() not imported");
    expect(msg).toContain("attempt 3 of 3");
  });

  test("no retry section when no retryContext", () => {
    const msg = buildUserMessage(minimalComponent);
    expect(msg).not.toContain("Previous Errors");
    expect(msg).not.toContain("attempt");
  });

  test("no dependency section when no dependencies", () => {
    const msg = buildUserMessage(fullComponent);
    expect(msg).not.toContain("Dependency Interfaces");
  });
});
