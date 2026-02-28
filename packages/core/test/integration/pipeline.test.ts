/**
 * Integration tests for the full Stitch compilation pipeline.
 * These exercise the real pipeline end-to-end with a mock AI service.
 *
 * RED until engine.ts lands. That's the point.
 */
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type {
  AIGenerationService,
  GenerationRequest,
  GenerationResult,
  ProgressReporter,
  StitchConfig,
} from "../../src/types";

// ─── Fixtures ──────────────────────────────────────────────────

const FIXTURES_DIR = join(import.meta.dir, "../fixtures/specs");
const PROMPT_PATH = resolve(import.meta.dir, "../../prompts/react.md");

const VALID_BUTTON_TSX = `
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "../../lib/utils";

const buttonVariants = cva("inline-flex items-center justify-center rounded-md font-medium transition-colors", {
  variants: {
    variant: {
      primary: "bg-primary text-white hover:bg-primary-hover",
      secondary: "border border-primary/20 text-primary",
      destructive: "bg-destructive text-white",
      ghost: "text-foreground hover:bg-foreground/5",
    },
    size: {
      sm: "h-8 px-3 text-sm",
      md: "h-10 px-4 text-sm",
      lg: "h-12 px-6 text-base",
    },
  },
  defaultVariants: { variant: "primary", size: "md" },
});

type ButtonProps = React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    icon?: React.ReactNode;
    loading?: boolean;
  };

function Button({ className, variant, size, icon, loading, disabled, children, ...props }: ButtonProps) {
  return (
    <button
      className={cn(buttonVariants({ variant, size }), className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {children}
    </button>
  );
}

export { Button, buttonVariants };
export type { ButtonProps };
`.trim();

const VALID_CARD_TSX = `
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "../../lib/utils";

const cardVariants = cva("rounded-card bg-background text-foreground", {
  variants: {
    variant: {
      default: "shadow-card",
      outlined: "border",
      elevated: "shadow-dropdown",
    },
    size: {
      sm: "p-sm",
      md: "p-md",
      lg: "p-lg",
    },
  },
  defaultVariants: { variant: "default", size: "md" },
});

type CardProps = React.ComponentProps<"div"> & VariantProps<typeof cardVariants>;

function Card({ className, variant, size, children, ...props }: CardProps) {
  return (
    <div className={cn(cardVariants({ variant, size }), className)} {...props}>
      {children}
    </div>
  );
}

export { Card, cardVariants };
export type { CardProps };
`.trim();

// ─── Mock AI Service ───────────────────────────────────────────

class MockAIService implements AIGenerationService {
  private responses: Map<string, string>;

  constructor(responses: Record<string, string>) {
    this.responses = new Map(Object.entries(responses));
  }

  async generate(
    request: GenerationRequest,
    _signal: AbortSignal,
    reporter: ProgressReporter,
  ): Promise<GenerationResult> {
    const code = this.responses.get(request.component.name);
    reporter.update(`Generating ${request.component.name}...`);

    if (!code) {
      return {
        component: request.component.name,
        status: "failed",
        error: {
          code: "A003",
          severity: "component",
          message: `No mock response for ${request.component.name}`,
        },
        retries: 0,
        usage: { inputTokens: 0, outputTokens: 0 },
      };
    }

    return {
      component: request.component.name,
      status: "succeeded",
      code,
      retries: 0,
      usage: { inputTokens: 100, outputTokens: 500 },
    };
  }

  async generateBatch(
    requests: GenerationRequest[],
    signal: AbortSignal,
    reporter: ProgressReporter,
  ): Promise<GenerationResult[]> {
    return Promise.all(requests.map((r) => this.generate(r, signal, reporter)));
  }
}

// ─── Helpers ───────────────────────────────────────────────────

let tmpDir: string;

beforeEach(async () => {
  tmpDir = await mkdtemp(join(tmpdir(), "stitch-integration-"));
});

afterEach(async () => {
  await rm(tmpDir, { recursive: true, force: true });
});

function makeConfig(outputDir: string): StitchConfig {
  return {
    name: "test-ds",
    version: "0.1.0",
    description: "Integration test design system",
    tokens: join(FIXTURES_DIR, "tokens"),
    components: join(FIXTURES_DIR, "components"),
    targets: {
      react: {
        output: outputDir,
        options: { styling: "cva+tailwind", typescript: "strict" },
      },
    },
    rootDir: FIXTURES_DIR,
  };
}

// ─── Tests ─────────────────────────────────────────────────────

describe("pipeline: full compilation", () => {
  test("generates output files for all components", async () => {
    // Engine import will fail until engine.ts exists — that's TDD
    const { StitchEngine } = await import("../../src/core/engine");
    const outputDir = join(tmpDir, "dist/react");
    const config = makeConfig(outputDir);
    const mockAI = new MockAIService({
      Button: VALID_BUTTON_TSX,
      Card: VALID_CARD_TSX,
    });

    const engine = new StitchEngine(config, {
      aiService: mockAI,
      promptPath: PROMPT_PATH,
    });
    const summary = await engine.compile({});

    // Should have results for Button, Card, and Combobox
    expect(summary.results.length).toBeGreaterThanOrEqual(2);

    // Button and Card should succeed
    const button = summary.results.find((r) => r.component === "Button");
    const card = summary.results.find((r) => r.component === "Card");
    expect(button?.status).toBe("succeeded");
    expect(card?.status).toBe("succeeded");
  });

  test("writes token output files", async () => {
    const { StitchEngine } = await import("../../src/core/engine");
    const outputDir = join(tmpDir, "dist/react");
    const config = makeConfig(outputDir);
    const mockAI = new MockAIService({
      Button: VALID_BUTTON_TSX,
      Card: VALID_CARD_TSX,
    });

    const engine = new StitchEngine(config, {
      aiService: mockAI,
      promptPath: PROMPT_PATH,
    });
    await engine.compile({});

    // Token CSS should exist
    const tokensCSS = Bun.file(join(outputDir, "tokens/tokens.css"));
    expect(await tokensCSS.exists()).toBe(true);

    const content = await tokensCSS.text();
    expect(content).toContain(":root");
    expect(content).toContain("--color-primary");
    expect(content).toContain("--spacing-md");

    // Tailwind theme should exist
    const tailwind = Bun.file(join(outputDir, "tokens/tailwind.css"));
    expect(await tailwind.exists()).toBe(true);
    const twContent = await tailwind.text();
    expect(twContent).toContain("@theme");
  });

  test("writes utility file", async () => {
    const { StitchEngine } = await import("../../src/core/engine");
    const outputDir = join(tmpDir, "dist/react");
    const config = makeConfig(outputDir);
    const mockAI = new MockAIService({ Button: VALID_BUTTON_TSX });

    const engine = new StitchEngine(config, {
      aiService: mockAI,
      promptPath: PROMPT_PATH,
    });
    await engine.compile({});

    const utils = Bun.file(join(outputDir, "lib/utils.ts"));
    expect(await utils.exists()).toBe(true);
    const content = await utils.text();
    expect(content).toContain("cn");
    expect(content).toContain("clsx");
    expect(content).toContain("twMerge");
  });

  test("writes barrel exports", async () => {
    const { StitchEngine } = await import("../../src/core/engine");
    const outputDir = join(tmpDir, "dist/react");
    const config = makeConfig(outputDir);
    const mockAI = new MockAIService({ Button: VALID_BUTTON_TSX });

    const engine = new StitchEngine(config, {
      aiService: mockAI,
      promptPath: PROMPT_PATH,
    });
    await engine.compile({});

    // Component barrel
    const barrel = Bun.file(join(outputDir, "components/button/index.ts"));
    expect(await barrel.exists()).toBe(true);

    // Root barrel
    const root = Bun.file(join(outputDir, "index.ts"));
    expect(await root.exists()).toBe(true);
  });

  test("summary totals are correct", async () => {
    const { StitchEngine } = await import("../../src/core/engine");
    const outputDir = join(tmpDir, "dist/react");
    const config = makeConfig(outputDir);
    // Only provide Button mock — Card and Combobox will fail
    const mockAI = new MockAIService({ Button: VALID_BUTTON_TSX });

    const engine = new StitchEngine(config, {
      aiService: mockAI,
      promptPath: PROMPT_PATH,
    });
    const summary = await engine.compile({});

    expect(summary.totals.succeeded).toBeGreaterThanOrEqual(1);
    expect(summary.duration).toBeGreaterThan(0);
    expect(
      summary.totals.succeeded +
        summary.totals.failed +
        summary.totals.cached +
        summary.totals.locked +
        summary.totals.skipped,
    ).toBe(summary.results.length);
  });
});

describe("pipeline: caching", () => {
  test("second compile with no changes returns cached results", async () => {
    const { StitchEngine } = await import("../../src/core/engine");
    const outputDir = join(tmpDir, "dist/react");
    const config = makeConfig(outputDir);
    const mockAI = new MockAIService({ Button: VALID_BUTTON_TSX });

    const engine = new StitchEngine(config, {
      aiService: mockAI,
      promptPath: PROMPT_PATH,
    });

    // First compile
    const first = await engine.compile({});
    const buttonFirst = first.results.find((r) => r.component === "Button");
    expect(buttonFirst?.status).toBe("succeeded");

    // Second compile — should be cached
    const second = await engine.compile({});
    const buttonSecond = second.results.find((r) => r.component === "Button");
    expect(buttonSecond?.status).toBe("cached");
  });

  test("force flag bypasses cache", async () => {
    const { StitchEngine } = await import("../../src/core/engine");
    const outputDir = join(tmpDir, "dist/react");
    const config = makeConfig(outputDir);
    const mockAI = new MockAIService({ Button: VALID_BUTTON_TSX });

    const engine = new StitchEngine(config, {
      aiService: mockAI,
      promptPath: PROMPT_PATH,
    });

    // First compile
    await engine.compile({});

    // Second compile with force
    const second = await engine.compile({ force: true });
    const button = second.results.find((r) => r.component === "Button");
    expect(button?.status).toBe("succeeded"); // regenerated, not cached
  });
});

describe("pipeline: locking", () => {
  test("locked component is skipped", async () => {
    const { StitchEngine } = await import("../../src/core/engine");
    const { StateManager } = await import("../../src/core/state");
    const outputDir = join(tmpDir, "dist/react");
    const stateDir = join(tmpDir, ".stitch");
    const config = makeConfig(outputDir);
    const mockAI = new MockAIService({ Button: VALID_BUTTON_TSX });

    const engine = new StitchEngine(config, {
      aiService: mockAI,
      promptPath: PROMPT_PATH,
      stateDir,
    });

    // First compile
    await engine.compile({});

    // Lock Button using the same stateDir the engine uses
    const state = new StateManager(stateDir);
    await state.lockComponent("Button", "react");

    // Second compile — Button should be locked (lock checked before cache)
    const second = await engine.compile({});
    const button = second.results.find((r) => r.component === "Button");
    expect(button?.status).toBe("locked");
  });
});

describe("pipeline: dry run", () => {
  test("reports changes without writing files", async () => {
    const { StitchEngine } = await import("../../src/core/engine");
    const outputDir = join(tmpDir, "dist/react");
    const config = makeConfig(outputDir);
    const mockAI = new MockAIService({ Button: VALID_BUTTON_TSX });

    const engine = new StitchEngine(config, {
      dryRun: true,
      aiService: mockAI,
      promptPath: PROMPT_PATH,
    });
    const summary = await engine.compile({});

    // Should report what would change
    expect(summary.results.length).toBeGreaterThan(0);

    // But no files written
    const buttonFile = Bun.file(
      join(outputDir, "components/button/button.tsx"),
    );
    expect(await buttonFile.exists()).toBe(false);
  });
});

describe("pipeline: single component", () => {
  test("only compiles specified component", async () => {
    const { StitchEngine } = await import("../../src/core/engine");
    const outputDir = join(tmpDir, "dist/react");
    const config = makeConfig(outputDir);
    const mockAI = new MockAIService({
      Button: VALID_BUTTON_TSX,
      Card: VALID_CARD_TSX,
    });

    const engine = new StitchEngine(config, {
      aiService: mockAI,
      promptPath: PROMPT_PATH,
    });
    const summary = await engine.compile({ component: "Button" });

    // Only Button in results
    expect(summary.results.length).toBe(1);
    expect(summary.results[0]!.component).toBe("Button");
  });
});

describe("pipeline: events", () => {
  test("emits lifecycle events", async () => {
    const { StitchEngine } = await import("../../src/core/engine");
    const outputDir = join(tmpDir, "dist/react");
    const config = makeConfig(outputDir);
    const mockAI = new MockAIService({ Button: VALID_BUTTON_TSX });

    const engine = new StitchEngine(config, {
      aiService: mockAI,
      promptPath: PROMPT_PATH,
    });

    const events: string[] = [];
    engine.on("*", (event) => events.push(event.type));

    await engine.compile({ component: "Button" });

    expect(events).toContain("build:start");
    expect(events).toContain("tokens:resolved");
    expect(events).toContain("component:start");
    expect(events).toContain("component:done");
    expect(events).toContain("build:done");
  });
});

describe("pipeline: error resilience", () => {
  test("one component failure does not block siblings", async () => {
    const { StitchEngine } = await import("../../src/core/engine");
    const outputDir = join(tmpDir, "dist/react");
    const config = makeConfig(outputDir);
    // Button succeeds, Card has no mock → fails, Combobox has no mock → fails
    const mockAI = new MockAIService({ Button: VALID_BUTTON_TSX });

    const engine = new StitchEngine(config, {
      aiService: mockAI,
      promptPath: PROMPT_PATH,
    });
    const summary = await engine.compile({});

    const button = summary.results.find((r) => r.component === "Button");
    expect(button?.status).toBe("succeeded");
    // Other components should fail gracefully, not crash the build
    expect(summary.totals.failed).toBeGreaterThan(0);
  });
});

describe("pipeline: validate", () => {
  test("valid specs pass validation", async () => {
    const { StitchEngine } = await import("../../src/core/engine");
    const outputDir = join(tmpDir, "dist/react");
    const config = makeConfig(outputDir);
    const mockAI = new MockAIService({});

    const engine = new StitchEngine(config, {
      aiService: mockAI,
      promptPath: PROMPT_PATH,
    });
    const result = await engine.validate();

    expect(result.valid).toBe(true);
    expect(result.specs.tokens).toBeGreaterThan(0);
    expect(result.specs.components).toBeGreaterThan(0);
  });
});
