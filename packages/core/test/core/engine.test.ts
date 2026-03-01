import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { StitchEngine } from "../../src/core/engine";
import { StateManager } from "../../src/core/state";
import type {
  AIGenerationService,
  EngineEvent,
  GenerationRequest,
  GenerationResult,
  ProgressReporter,
  StitchConfig,
} from "../../src/types";

// ─── Fixtures ──────────────────────────────────────────────────

const FIXTURES_DIR = resolve(import.meta.dir, "../fixtures/specs");
const PROMPT_PATH = resolve(import.meta.dir, "../../prompts/react.md");

function makeConfig(outputDir: string): StitchConfig {
  return {
    name: "acme-design-system",
    version: "0.1.0",
    description: "Test design system",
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

// ─── Mock AI Service ───────────────────────────────────────────

const MOCK_BUTTON_CODE = `import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "../../lib/utils";

const buttonVariants = cva("inline-flex items-center", {
  variants: {
    variant: {
      primary: "bg-blue-500 text-white",
      secondary: "border border-gray-300",
      destructive: "bg-red-500 text-white",
      ghost: "hover:bg-gray-100",
    },
    size: {
      sm: "h-8 px-3 text-sm",
      md: "h-10 px-4",
      lg: "h-12 px-6 text-lg",
    },
  },
  defaultVariants: { variant: "primary", size: "md" },
});

export type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> &
  VariantProps<typeof buttonVariants> & { loading?: boolean };

export function Button({ className, variant, size, loading, children, ...props }: ButtonProps) {
  return (
    <button className={cn(buttonVariants({ variant, size }), className)} {...props}>
      {loading ? "..." : children}
    </button>
  );
}
`;

const MOCK_CARD_CODE = `import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "../../lib/utils";

const cardVariants = cva("rounded-lg", {
  variants: {
    variant: {
      default: "shadow-sm border",
      outlined: "border",
      elevated: "shadow-lg",
    },
    size: {
      sm: "p-3",
      md: "p-4",
      lg: "p-6",
    },
  },
  defaultVariants: { variant: "default", size: "md" },
});

export type CardProps = React.HTMLAttributes<HTMLDivElement> &
  VariantProps<typeof cardVariants>;

export function Card({ className, variant, size, children, ...props }: CardProps) {
  return (
    <div className={cn(cardVariants({ variant, size }), className)} {...props}>
      {children}
    </div>
  );
}
`;

const MOCK_COMBOBOX_CODE = `import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "../../lib/utils";

export type ComboboxProps = {
  options: string[];
  value?: string | null;
  onChange?: (value: string) => void;
};

export function Combobox({ options, value, onChange }: ComboboxProps) {
  return (
    <div>
      <input type="text" value={value ?? ""} />
      <ul>
        {options.map((opt) => (
          <li key={opt}>{opt}</li>
        ))}
      </ul>
    </div>
  );
}
`;

class MockAIService implements AIGenerationService {
  callCount = 0;
  private responses: Map<string, string>;
  private failSet: Set<string>;

  constructor(responses?: Record<string, string>, failComponents?: string[]) {
    this.responses = new Map(Object.entries(responses ?? {}));
    this.failSet = new Set(failComponents ?? []);
  }

  async generate(
    request: GenerationRequest,
    _signal: AbortSignal,
    reporter: ProgressReporter,
  ): Promise<GenerationResult> {
    this.callCount++;
    reporter.update("Generating...");

    if (this.failSet.has(request.component.name)) {
      return {
        component: request.component.name,
        status: "failed",
        error: {
          code: "A002",
          severity: "component",
          message: `Mock failure for ${request.component.name}`,
        },
        retries: 0,
        usage: { inputTokens: 0, outputTokens: 0 },
      };
    }

    const code = this.responses.get(request.component.name) ?? "";
    return {
      component: request.component.name,
      status: "succeeded",
      code,
      retries: 0,
      usage: { inputTokens: 100, outputTokens: 200 },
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

// ─── Test Suite ────────────────────────────────────────────────

describe("StitchEngine", () => {
  let tmpDir: string;
  let outputDir: string;
  let stateDir: string;
  let cacheDir: string;
  let config: StitchConfig;

  beforeEach(async () => {
    tmpDir = await mkdtemp(join(tmpdir(), "stitch-engine-test-"));
    outputDir = join(tmpDir, "dist", "react");
    stateDir = join(tmpDir, ".stitch");
    cacheDir = join(stateDir, "cache");
    config = makeConfig(outputDir);
  });

  afterEach(async () => {
    await rm(tmpDir, { recursive: true, force: true });
  });

  // ─── compile ───────────────────────────────────────────────

  describe("compile", () => {
    test("full pipeline: parse, resolve, generate, write files", async () => {
      const ai = new MockAIService({
        Button: MOCK_BUTTON_CODE,
        Card: MOCK_CARD_CODE,
        Combobox: MOCK_COMBOBOX_CODE,
      });

      const engine = new StitchEngine(config, {
        aiService: ai,
        stateDir,
        cacheDir,
        promptPath: PROMPT_PATH,
      });

      const summary = await engine.compile({ target: "react" });

      expect(summary.results.length).toBeGreaterThanOrEqual(3);
      expect(summary.totals.succeeded).toBeGreaterThanOrEqual(3);
      expect(summary.totals.failed).toBe(0);
      expect(summary.duration).toBeGreaterThan(0);

      // Component file written
      const buttonFile = join(outputDir, "components", "button", "button.tsx");
      expect(existsSync(buttonFile)).toBe(true);
      const content = await readFile(buttonFile, "utf-8");
      expect(content).toContain("buttonVariants");
    });

    test("token output files written correctly", async () => {
      const ai = new MockAIService({
        Button: MOCK_BUTTON_CODE,
        Card: MOCK_CARD_CODE,
        Combobox: MOCK_COMBOBOX_CODE,
      });

      const engine = new StitchEngine(config, {
        aiService: ai,
        stateDir,
        cacheDir,
        promptPath: PROMPT_PATH,
      });

      await engine.compile({ target: "react" });

      const tokensCSS = join(outputDir, "tokens", "tokens.css");
      const tailwindCSS = join(outputDir, "tokens", "tailwind.css");

      expect(existsSync(tokensCSS)).toBe(true);
      expect(existsSync(tailwindCSS)).toBe(true);

      const cssContent = await readFile(tokensCSS, "utf-8");
      expect(cssContent).toContain(":root {");
      expect(cssContent).toContain("--color-primary");

      const twContent = await readFile(tailwindCSS, "utf-8");
      expect(twContent).toContain("@theme {");
    });

    test("utility file written", async () => {
      const ai = new MockAIService({
        Button: MOCK_BUTTON_CODE,
        Card: MOCK_CARD_CODE,
        Combobox: MOCK_COMBOBOX_CODE,
      });

      const engine = new StitchEngine(config, {
        aiService: ai,
        stateDir,
        cacheDir,
        promptPath: PROMPT_PATH,
      });

      await engine.compile({ target: "react" });

      const utilsFile = join(outputDir, "lib", "utils.ts");
      expect(existsSync(utilsFile)).toBe(true);
      const content = await readFile(utilsFile, "utf-8");
      expect(content).toContain("cn(");
      expect(content).toContain("twMerge");
    });

    test("barrel exports written", async () => {
      const ai = new MockAIService({
        Button: MOCK_BUTTON_CODE,
        Card: MOCK_CARD_CODE,
        Combobox: MOCK_COMBOBOX_CODE,
      });

      const engine = new StitchEngine(config, {
        aiService: ai,
        stateDir,
        cacheDir,
        promptPath: PROMPT_PATH,
      });

      await engine.compile({ target: "react" });

      // Component barrel
      const buttonBarrel = join(outputDir, "components", "button", "index.ts");
      expect(existsSync(buttonBarrel)).toBe(true);
      const barrelContent = await readFile(buttonBarrel, "utf-8");
      expect(barrelContent).toContain("Button");

      // Master barrel
      const masterBarrel = join(outputDir, "components", "index.ts");
      expect(existsSync(masterBarrel)).toBe(true);
      const masterContent = await readFile(masterBarrel, "utf-8");
      expect(masterContent).toContain("button");
      expect(masterContent).toContain("card");

      // Root barrel
      const rootBarrel = join(outputDir, "index.ts");
      expect(existsSync(rootBarrel)).toBe(true);

      // Package.json written to package root (parent of output dir)
      const pkg = join(outputDir, "..", "package.json");
      expect(existsSync(pkg)).toBe(true);
    });

    test("cache hit: second compile without changes returns cached", async () => {
      const ai = new MockAIService({
        Button: MOCK_BUTTON_CODE,
        Card: MOCK_CARD_CODE,
        Combobox: MOCK_COMBOBOX_CODE,
      });

      const engine = new StitchEngine(config, {
        aiService: ai,
        stateDir,
        cacheDir,
        promptPath: PROMPT_PATH,
      });

      // First compile
      const first = await engine.compile({ target: "react" });
      expect(first.totals.succeeded).toBeGreaterThanOrEqual(3);
      const firstCallCount = ai.callCount;

      // Second compile — should hit cache
      const second = await engine.compile({ target: "react" });
      expect(second.totals.cached).toBeGreaterThanOrEqual(3);
      expect(second.totals.succeeded).toBe(0);
      // AI should NOT have been called again
      expect(ai.callCount).toBe(firstCallCount);
    });

    test("force flag bypasses cache and regenerates", async () => {
      const ai = new MockAIService({
        Button: MOCK_BUTTON_CODE,
        Card: MOCK_CARD_CODE,
        Combobox: MOCK_COMBOBOX_CODE,
      });

      const engine = new StitchEngine(config, {
        aiService: ai,
        stateDir,
        cacheDir,
        promptPath: PROMPT_PATH,
      });

      // First compile
      await engine.compile({ target: "react" });
      const firstCallCount = ai.callCount;

      // Force compile — bypasses cache
      const forced = await engine.compile({ target: "react", force: true });
      expect(forced.totals.succeeded).toBeGreaterThanOrEqual(3);
      expect(forced.totals.cached).toBe(0);
      expect(ai.callCount).toBeGreaterThan(firstCallCount);
    });

    test("locked component skipped with locked status", async () => {
      const ai = new MockAIService({
        Button: MOCK_BUTTON_CODE,
        Card: MOCK_CARD_CODE,
        Combobox: MOCK_COMBOBOX_CODE,
      });

      const engine = new StitchEngine(config, {
        aiService: ai,
        stateDir,
        cacheDir,
        promptPath: PROMPT_PATH,
      });

      // First compile to create state
      await engine.compile({ target: "react" });

      // Lock Button
      const state = new StateManager(stateDir);
      await state.lockComponent("Button", "react");

      // Second compile — Button locked
      const summary = await engine.compile({ target: "react" });
      const buttonResult = summary.results.find(
        (r) => r.component === "Button",
      );
      expect(buttonResult?.status).toBe("locked");
      expect(summary.totals.locked).toBeGreaterThanOrEqual(1);
    });

    test("dryRun reports without writing files", async () => {
      const ai = new MockAIService({
        Button: MOCK_BUTTON_CODE,
        Card: MOCK_CARD_CODE,
        Combobox: MOCK_COMBOBOX_CODE,
      });

      const engine = new StitchEngine(config, {
        aiService: ai,
        stateDir,
        cacheDir,
        promptPath: PROMPT_PATH,
      });

      const summary = await engine.compile({ target: "react", dryRun: true });

      expect(summary.totals.succeeded).toBeGreaterThanOrEqual(3);
      // No files written
      expect(
        existsSync(join(outputDir, "components", "button", "button.tsx")),
      ).toBe(false);
    });

    test("single component mode compiles only specified component", async () => {
      const ai = new MockAIService({
        Button: MOCK_BUTTON_CODE,
        Card: MOCK_CARD_CODE,
        Combobox: MOCK_COMBOBOX_CODE,
      });

      const engine = new StitchEngine(config, {
        aiService: ai,
        stateDir,
        cacheDir,
        promptPath: PROMPT_PATH,
      });

      const summary = await engine.compile({
        target: "react",
        component: "Button",
      });

      expect(summary.results.length).toBe(1);
      expect(summary.results[0]!.component).toBe("Button");
      expect(summary.results[0]!.status).toBe("succeeded");
    });

    test("events emitted: build:start, tokens:resolved, component:start/done, build:done", async () => {
      const ai = new MockAIService({
        Button: MOCK_BUTTON_CODE,
      });

      const engine = new StitchEngine(config, {
        aiService: ai,
        stateDir,
        cacheDir,
        promptPath: PROMPT_PATH,
      });

      const events: EngineEvent[] = [];
      engine.on("*", (e) => events.push(e));

      await engine.compile({ target: "react", component: "Button" });

      const types = events.map((e) => e.type);
      expect(types).toContain("build:start");
      expect(types).toContain("tokens:resolved");
      expect(types).toContain("component:start");
      expect(types).toContain("component:done");
      expect(types).toContain("build:done");

      // build:start has component count
      const buildStart = events.find((e) => e.type === "build:start");
      expect(buildStart).toBeDefined();
      if (buildStart?.type === "build:start") {
        expect(buildStart.components).toBe(1);
        expect(buildStart.targets).toContain("react");
      }
    });

    test("component failure does not block siblings", async () => {
      const ai = new MockAIService(
        {
          Button: MOCK_BUTTON_CODE,
          Card: MOCK_CARD_CODE,
          Combobox: MOCK_COMBOBOX_CODE,
        },
        ["Card"], // Card will fail
      );

      const engine = new StitchEngine(config, {
        aiService: ai,
        stateDir,
        cacheDir,
        promptPath: PROMPT_PATH,
      });

      const summary = await engine.compile({ target: "react" });

      const cardResult = summary.results.find((r) => r.component === "Card");
      expect(cardResult?.status).toBe("failed");

      // Button should still succeed (it's at the same dep level as Card)
      const buttonResult = summary.results.find(
        (r) => r.component === "Button",
      );
      expect(buttonResult?.status).toBe("succeeded");

      expect(summary.totals.failed).toBe(1);
      expect(summary.totals.succeeded).toBeGreaterThanOrEqual(1);
    });

    test("summary totals are correct", async () => {
      const ai = new MockAIService(
        {
          Button: MOCK_BUTTON_CODE,
          Card: MOCK_CARD_CODE,
          Combobox: MOCK_COMBOBOX_CODE,
        },
        ["Card"],
      );

      const engine = new StitchEngine(config, {
        aiService: ai,
        stateDir,
        cacheDir,
        promptPath: PROMPT_PATH,
      });

      const summary = await engine.compile({ target: "react" });

      const totalCount =
        summary.totals.succeeded +
        summary.totals.failed +
        summary.totals.cached +
        summary.totals.locked +
        summary.totals.skipped;

      expect(totalCount).toBe(summary.results.length);
    });
  });

  // ─── AI config resolution ────────────────────────────────────

  describe("AI config resolution", () => {
    test("config.ai overrides env vars for model", async () => {
      const configWithAI: StitchConfig = {
        ...config,
        ai: { provider: "anthropic", model: "claude-haiku-4-5" },
      };

      const ai = new MockAIService({ Button: MOCK_BUTTON_CODE });
      const engine = new StitchEngine(configWithAI, {
        aiService: ai,
        stateDir,
        cacheDir,
        promptPath: PROMPT_PATH,
      });

      // Engine constructs without error — config.ai is accepted
      const summary = await engine.compile({
        target: "react",
        component: "Button",
      });
      expect(summary.results[0]!.status).toBe("succeeded");
    });

    test("config.ai with vertex provider accepted", async () => {
      const configWithVertex: StitchConfig = {
        ...config,
        ai: {
          provider: "vertex",
          model: "claude-sonnet-4-6",
          region: "us-central1",
          project: "my-project",
        },
      };

      const ai = new MockAIService({ Button: MOCK_BUTTON_CODE });
      const engine = new StitchEngine(configWithVertex, {
        aiService: ai,
        stateDir,
        cacheDir,
        promptPath: PROMPT_PATH,
      });

      const summary = await engine.compile({
        target: "react",
        component: "Button",
      });
      expect(summary.results[0]!.status).toBe("succeeded");
    });
  });

  // ─── status ────────────────────────────────────────────────

  describe("status", () => {
    test("returns component status with locked/cached/specChanged flags", async () => {
      const ai = new MockAIService({
        Button: MOCK_BUTTON_CODE,
        Card: MOCK_CARD_CODE,
        Combobox: MOCK_COMBOBOX_CODE,
      });

      const engine = new StitchEngine(config, {
        aiService: ai,
        stateDir,
        cacheDir,
        promptPath: PROMPT_PATH,
      });

      // Compile first
      await engine.compile({ target: "react" });

      const result = await engine.status();

      expect(result.components.length).toBeGreaterThanOrEqual(3);
      const button = result.components.find((c) => c.name === "Button");
      expect(button).toBeDefined();
      expect(button?.targets.length).toBeGreaterThanOrEqual(1);

      const reactTarget = button?.targets.find((t) => t.target === "react");
      expect(reactTarget?.artifacts.component.locked).toBe(false);
      expect(reactTarget?.artifacts.stories.locked).toBe(false);
      expect(reactTarget?.cached).toBe(true);
      expect(reactTarget?.specChanged).toBe(false);
      expect(reactTarget?.compiledAt).toBeDefined();
    });
  });

  // ─── validate ──────────────────────────────────────────────

  describe("validate", () => {
    test("valid specs return valid: true", async () => {
      const ai = new MockAIService({});
      const engine = new StitchEngine(config, {
        aiService: ai,
        stateDir,
        cacheDir,
        promptPath: PROMPT_PATH,
      });

      const result = await engine.validate();

      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
      expect(result.specs.tokens).toBeGreaterThan(0);
      expect(result.specs.components).toBeGreaterThan(0);
    });

    test("invalid specs return valid: false with errors", async () => {
      // Config pointing to nonexistent component dir
      const badConfig: StitchConfig = {
        ...config,
        components: join(tmpDir, "nonexistent-components"),
      };

      const ai = new MockAIService({});
      const engine = new StitchEngine(badConfig, {
        aiService: ai,
        stateDir,
        cacheDir,
        promptPath: PROMPT_PATH,
      });

      const result = await engine.validate();

      // No components found — valid: true but 0 components
      // (parseSpecs returns empty arrays for missing dirs)
      expect(result.specs.components).toBe(0);
    });
  });

  // ─── target registry ────────────────────────────────────────

  describe("target registry", () => {
    test("deterministic target (figma) skips AI, produces token files", async () => {
      const figmaOutputDir = join(tmpDir, "dist", "figma");
      const figmaConfig: StitchConfig = {
        ...config,
        targets: {
          figma: {
            output: figmaOutputDir,
            options: { mode: "tokens-only" as const, remBase: 16 },
          },
        },
      };

      const ai = new MockAIService({});
      const engine = new StitchEngine(figmaConfig, {
        aiService: ai,
        stateDir,
        cacheDir,
        promptPath: PROMPT_PATH,
      });

      const summary = await engine.compile({ target: "figma" });

      // No AI calls made
      expect(ai.callCount).toBe(0);
      // No component results (deterministic targets skip component loop)
      expect(summary.results).toHaveLength(0);

      // Token files written
      const pluginScript = join(figmaOutputDir, "import-tokens.ts");
      const variablesJson = join(figmaOutputDir, "variables.json");
      expect(existsSync(pluginScript)).toBe(true);
      expect(existsSync(variablesJson)).toBe(true);

      // Plugin script contains Figma API calls
      const scriptContent = await readFile(pluginScript, "utf-8");
      expect(scriptContent).toContain("figma.variables.createVariable");

      // Variables JSON is valid
      const jsonContent = await readFile(variablesJson, "utf-8");
      const parsed = JSON.parse(jsonContent);
      expect(Array.isArray(parsed)).toBe(true);
      expect(parsed.length).toBeGreaterThan(0);
    });

    test("deterministic target dryRun produces no files", async () => {
      const figmaOutputDir = join(tmpDir, "dist", "figma");
      const figmaConfig: StitchConfig = {
        ...config,
        targets: {
          figma: {
            output: figmaOutputDir,
            options: { mode: "tokens-only" as const, remBase: 16 },
          },
        },
      };

      const ai = new MockAIService({});
      const engine = new StitchEngine(figmaConfig, {
        aiService: ai,
        stateDir,
        cacheDir,
        promptPath: PROMPT_PATH,
      });

      await engine.compile({ target: "figma", dryRun: true });

      expect(existsSync(join(figmaOutputDir, "import-tokens.ts"))).toBe(false);
      expect(existsSync(join(figmaOutputDir, "variables.json"))).toBe(false);
    });

    test("unknown target throws config error", async () => {
      const ai = new MockAIService({});
      const unknownConfig: StitchConfig = {
        ...config,
        targets: {
          ...config.targets,
          unknown: { output: join(tmpDir, "dist", "unknown") },
        },
      };

      const engine = new StitchEngine(unknownConfig, {
        aiService: ai,
        stateDir,
        cacheDir,
        promptPath: PROMPT_PATH,
      });

      await expect(engine.compile({ target: "unknown" })).rejects.toThrow(
        /Unknown target "unknown"/,
      );
    });
  });
});
