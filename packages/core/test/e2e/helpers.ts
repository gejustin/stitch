/**
 * helpers.ts — E2E test runner for Stitch CLI.
 *
 * Spawns `bun <cli-path>` as a child process and captures output.
 * Each test gets an isolated temp directory with optional `stitch init` scaffolding.
 */

import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

// ─── Constants ──────────────────────────────────────────────────

const PACKAGE_ROOT = resolve(import.meta.dir, "../..");
const CLI_PATH = join(PACKAGE_ROOT, "dist/cli/index.js");
const DEFAULT_TIMEOUT = 30_000;

// ─── Types ──────────────────────────────────────────────────────

export interface CLIResult {
  stdout: string;
  stderr: string;
  exitCode: number | null;
}

export interface RunOptions {
  /** Working directory for the CLI process. Defaults to temp dir. */
  cwd?: string;
  /** Extra environment variables. STITCH_TEST_AI=1 and NO_COLOR=1 are always set. */
  env?: Record<string, string>;
  /** CLI arguments (e.g., ["compile", "--target", "react"]) */
  args?: string[];
  /** Process timeout in ms. Default 30s. */
  timeout?: number;
}

export interface TestContext {
  /** Absolute path to the isolated temp directory */
  dir: string;
  /** Run CLI in this context's temp directory */
  run: (args: string[], opts?: Omit<RunOptions, "args">) => Promise<CLIResult>;
  /** Clean up the temp directory */
  cleanup: () => Promise<void>;
}

// ─── Core Runner ────────────────────────────────────────────────

/**
 * Spawn `bun <CLI_PATH>` with args, capture stdout/stderr/exitCode.
 */
export function runCLI(options: RunOptions = {}): Promise<CLIResult> {
  const {
    cwd = process.cwd(),
    env = {},
    args = [],
    timeout = DEFAULT_TIMEOUT,
  } = options;

  return new Promise<CLIResult>((resolve, reject) => {
    const proc = spawn("bun", [CLI_PATH, ...args], {
      cwd,
      env: {
        ...process.env,
        // Always mock AI — never make real API calls in E2E
        STITCH_TEST_AI: "1",
        // Disable color codes for easier assertion
        NO_COLOR: "1",
        // Remove any existing API key to prevent leakage
        ANTHROPIC_API_KEY: "",
        ...env,
      },
      stdio: ["pipe", "pipe", "pipe"],
      timeout,
    });

    let stdout = "";
    let stderr = "";

    proc.stdout.on("data", (chunk: Buffer) => {
      stdout += chunk.toString();
    });

    proc.stderr.on("data", (chunk: Buffer) => {
      stderr += chunk.toString();
    });

    proc.on("close", (code) => {
      resolve({ stdout, stderr, exitCode: code });
    });

    proc.on("error", (err) => {
      reject(err);
    });
  });
}

// ─── Test Context ───────────────────────────────────────────────

/**
 * Create an isolated test context with a temp directory.
 * Optionally scaffold via `stitch init --no-interactive`.
 */
export async function createTestContext(
  options: { init?: boolean; name?: string } = {},
): Promise<TestContext> {
  const dir = await mkdtemp(join(tmpdir(), "stitch-e2e-"));

  const run = (
    args: string[],
    opts?: Omit<RunOptions, "args">,
  ): Promise<CLIResult> =>
    runCLI({ cwd: dir, args, ...opts });

  const cleanup = async (): Promise<void> => {
    await rm(dir, { recursive: true, force: true });
  };

  if (options.init !== false) {
    const initArgs = ["init", options.name ?? "test-ds", "--no-interactive"];
    const result = await run(initArgs);
    if (result.exitCode !== 0) {
      await cleanup();
      throw new Error(
        `stitch init failed (exit ${result.exitCode}):\nstdout: ${result.stdout}\nstderr: ${result.stderr}`,
      );
    }
  }

  return { dir, run, cleanup };
}

/**
 * Create a bare test context (no init scaffolding).
 */
export async function createBareContext(): Promise<TestContext> {
  return createTestContext({ init: false });
}

// ─── Assertion Helpers ──────────────────────────────────────────

/**
 * Parse stdout as JSON (for --json commands).
 */
export function parseJSON<T = unknown>(stdout: string): T {
  return JSON.parse(stdout.trim()) as T;
}

/**
 * Parse stdout as NDJSON lines (for compile --json).
 */
export function parseNDJSON<T = unknown>(stdout: string): T[] {
  return stdout
    .trim()
    .split("\n")
    .filter((line) => line.trim().length > 0)
    .map((line) => JSON.parse(line) as T);
}
