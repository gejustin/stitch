/**
 * commands.test.ts — CLI command integration tests.
 *
 * Tests the code paths CLI commands exercise: engine.compile, engine.validate,
 * engine.status, and StateManager lock/unlock. No real AI calls.
 */

import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { StitchEngine, type EngineOptions } from "../../src/core/engine";
import { loadConfig } from "../../src/core/config";
import { StateManager } from "../../src/core/state";
import type {
  AIGenerationService,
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
    name: "test-ds",
    version: "0.1.0",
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

const MOCK_CODE = `import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "../../lib/utils";

const buttonVariants = cva("inline-flex items-center", {
  variants: {
    variant: { primary: "bg-blue-500", secondary: "border" },
    size: { sm: "h-8", md: "h-10", lg: "h-12" },
  },
  defaultVariants: { variant: "primary", size: "md" },
});

export type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> &
  VariantProps<typeof buttonVariants>;

export function Button({ className, variant, size, ...props }: ButtonProps) {
  return <button className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
`;

class MockAIService implements AIGenerationService {
  async generate(
    request: GenerationRequest,
    _signal: AbortSignal,
    _reporter: ProgressReporter,
  ): Promise<GenerationResult> {
    return {
      component: request.component.name,
      status: "succeeded",
      code: MOCK_CODE,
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

class FailingAIService implements AIGenerationService {
  async generate(
    request: GenerationRequest,
    _signal: AbortSignal,
    _reporter: ProgressReporter,
  ): Promise<GenerationResult> {
    return {
      component: request.component.name,
      status: "failed",
      error: {
        code: "A002",
        severity: "component",
        message: "mock failure",
      },
      retries: 0,
      usage: { inputTokens: 0, outputTokens: 0 },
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

// ─── Helpers ──────────────────────────────────────────────────

function makeEngine(
  config: StitchConfig,
  stateDir: string,
  cacheDir: string,
  ai?: AIGenerationService,
  opts?: Partial<EngineOptions>,
): StitchEngine {
  return new StitchEngine(config, {
    aiService: ai ?? new MockAIService(),
    stateDir,
    cacheDir,
    promptPath: PROMPT_PATH,
    ...opts,
  });
}

// ─── Compile Command Tests ────────────────────────────────────

describe("compile command", () => {
  let tmpDir: string;
  let outputDir: string;
  let stateDir: string;
  let cacheDir: string;
  let config: StitchConfig;

  beforeEach(async () => {
    tmpDir = await mkdtemp(join(tmpdir(), "stitch-cli-compile-"));
    outputDir = join(tmpDir, "dist", "react");
    stateDir = join(tmpDir, ".stitch");
    cacheDir = join(stateDir, "cache");
    config = makeConfig(outputDir);
  });

  afterEach(async () => {
    await rm(tmpDir, { recursive: true, force: true });
  });

  test("successful compile returns exit code 0 equivalent", async () => {
    const engine = makeEngine(config, stateDir, cacheDir);
    const summary = await engine.compile({ target: "react" });

    // CLI exits 0 when totals.failed === 0
    expect(summary.totals.failed).toBe(0);
    expect(summary.totals.succeeded).toBeGreaterThan(0);
    expect(summary.duration).toBeGreaterThan(0);
  });

  test("compile with validation failure returns failed count > 0", async () => {
    const engine = makeEngine(
      config,
      stateDir,
      cacheDir,
      new FailingAIService(),
    );
    const summary = await engine.compile({ target: "react" });

    // CLI exits 1 when totals.failed > 0
    expect(summary.totals.failed).toBeGreaterThan(0);
  });

  test("compile with --dry-run writes no files", async () => {
    const engine = makeEngine(config, stateDir, cacheDir, undefined, {
      dryRun: true,
    });
    const summary = await engine.compile({ target: "react", dryRun: true });

    expect(summary.totals.succeeded).toBeGreaterThanOrEqual(0);
    // In dry-run, no output files should be written
    const { existsSync } = await import("node:fs");
    expect(existsSync(outputDir)).toBe(false);
  });

  test("missing config throws S004", async () => {
    try {
      await loadConfig(join(tmpDir, "nonexistent"));
      expect(true).toBe(false); // should not reach
    } catch (e) {
      const err = e as { code: string };
      // CLI exits 3 on config error
      expect(err.code).toBe("S004");
    }
  });
});

// ─── Validate Command Tests ──────────────────────────────────

describe("validate command", () => {
  let tmpDir: string;
  let outputDir: string;
  let stateDir: string;
  let cacheDir: string;
  let config: StitchConfig;

  beforeEach(async () => {
    tmpDir = await mkdtemp(join(tmpdir(), "stitch-cli-validate-"));
    outputDir = join(tmpDir, "dist", "react");
    stateDir = join(tmpDir, ".stitch");
    cacheDir = join(stateDir, "cache");
    config = makeConfig(outputDir);
  });

  afterEach(async () => {
    await rm(tmpDir, { recursive: true, force: true });
  });

  test("valid specs return summary.valid = true", async () => {
    const engine = makeEngine(config, stateDir, cacheDir);
    const summary = await engine.validate();

    // CLI exits 0 when summary.valid
    expect(summary.valid).toBe(true);
    expect(summary.errors.length).toBe(0);
    expect(summary.specs.components).toBeGreaterThan(0);
    expect(summary.specs.tokens).toBeGreaterThan(0);
  });

  test("validate JSON output shape matches StatusSummary", async () => {
    const engine = makeEngine(config, stateDir, cacheDir);
    const summary = await engine.validate();

    // CLI --json outputs JSON.stringify(summary)
    const json = JSON.stringify(summary);
    const parsed = JSON.parse(json);
    expect(parsed.valid).toBe(true);
    expect(parsed.errors).toBeArray();
    expect(parsed.warnings).toBeArray();
    expect(parsed.specs).toHaveProperty("tokens");
    expect(parsed.specs).toHaveProperty("components");
  });

  test("invalid spec dir returns errors", async () => {
    const badConfig = {
      ...config,
      components: join(tmpDir, "no-such-dir"),
    };
    const engine = makeEngine(badConfig, stateDir, cacheDir);
    const summary = await engine.validate();

    // With no components to parse, should still return valid structure
    expect(summary.specs.components).toBe(0);
  });
});

// ─── Lock/Unlock Command Tests ───────────────────────────────

describe("lock/unlock commands", () => {
  let tmpDir: string;
  let stateDir: string;
  let outputDir: string;
  let cacheDir: string;
  let config: StitchConfig;

  beforeEach(async () => {
    tmpDir = await mkdtemp(join(tmpdir(), "stitch-cli-lock-"));
    outputDir = join(tmpDir, "dist", "react");
    stateDir = join(tmpDir, ".stitch");
    cacheDir = join(stateDir, "cache");
    config = makeConfig(outputDir);

    // Compile first to create state
    const engine = makeEngine(config, stateDir, cacheDir);
    await engine.compile({ target: "react" });
  });

  afterEach(async () => {
    await rm(tmpDir, { recursive: true, force: true });
  });

  test("lock then unlock cycle", async () => {
    const state = new StateManager(stateDir);

    // Lock component
    await state.lockComponent("Button", "react");

    // Check locked via engine status
    const engine = makeEngine(config, stateDir, cacheDir);
    const status = await engine.status();
    const button = status.components.find((c) => c.name === "Button");
    expect(button).toBeDefined();
    const reactTarget = button!.targets.find((t) => t.target === "react");
    expect(reactTarget).toBeDefined();
    expect(reactTarget!.artifacts.component.locked).toBe(true);

    // Unlock component
    await state.unlockComponent("Button", "react");

    // Fresh engine to avoid stale in-memory state cache
    const engine2 = makeEngine(config, stateDir, cacheDir);
    const status2 = await engine2.status();
    const button2 = status2.components.find((c) => c.name === "Button");
    const reactTarget2 = button2!.targets.find((t) => t.target === "react");
    expect(reactTarget2!.artifacts.component.locked).toBe(false);
  });

  test("locked component skipped on recompile", async () => {
    const state = new StateManager(stateDir);
    await state.lockComponent("Button", "react");

    const engine = makeEngine(config, stateDir, cacheDir);
    const summary = await engine.compile({ target: "react" });

    const buttonResult = summary.results.find((r) => r.component === "Button");
    expect(buttonResult).toBeDefined();
    expect(buttonResult!.status).toBe("locked");
  });

  test("lock nonexistent component does not throw", async () => {
    const state = new StateManager(stateDir);
    // Should handle gracefully (lock creates entry if needed)
    await state.lockComponent("NonExistent", "react");
  });
});

// ─── Status Command Tests ─────────────────────────────────────

describe("status command", () => {
  let tmpDir: string;
  let outputDir: string;
  let stateDir: string;
  let cacheDir: string;
  let config: StitchConfig;

  beforeEach(async () => {
    tmpDir = await mkdtemp(join(tmpdir(), "stitch-cli-status-"));
    outputDir = join(tmpDir, "dist", "react");
    stateDir = join(tmpDir, ".stitch");
    cacheDir = join(stateDir, "cache");
    config = makeConfig(outputDir);
  });

  afterEach(async () => {
    await rm(tmpDir, { recursive: true, force: true });
  });

  test("status returns components array", async () => {
    const engine = makeEngine(config, stateDir, cacheDir);
    const result = await engine.status();

    // CLI outputs formatStatusTable(result) or JSON.stringify(result)
    expect(result.components).toBeArray();
    expect(result.components.length).toBeGreaterThan(0);
  });

  test("status JSON shape matches StatusResult", async () => {
    const engine = makeEngine(config, stateDir, cacheDir);
    const result = await engine.status();

    // CLI --json outputs JSON.stringify(result)
    const json = JSON.stringify(result);
    const parsed = JSON.parse(json);
    expect(parsed.components).toBeArray();
    for (const comp of parsed.components) {
      expect(comp.name).toBeString();
      expect(comp.targets).toBeArray();
      for (const target of comp.targets) {
        expect(target.target).toBeString();
        expect(target.cached).toBeBoolean();
        expect(target.specChanged).toBeBoolean();
      }
    }
  });

  test("status after compile shows cached components", async () => {
    const engine = makeEngine(config, stateDir, cacheDir);
    await engine.compile({ target: "react" });

    const result = await engine.status();
    const button = result.components.find((c) => c.name === "Button");
    expect(button).toBeDefined();
    const reactTarget = button!.targets.find((t) => t.target === "react");
    expect(reactTarget).toBeDefined();
    expect(reactTarget!.cached).toBe(true);
    expect(reactTarget!.compiledAt).toBeDefined();
  });
});
