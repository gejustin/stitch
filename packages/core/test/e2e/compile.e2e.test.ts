/**
 * compile.e2e.test.ts — E2E tests for `stitch compile`.
 */

import { afterEach, describe, expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { join } from "node:path";
import {
  createBareContext,
  createTestContext,
  parseNDJSON,
  type TestContext,
} from "./helpers";

describe("e2e: compile", () => {
  let ctx: TestContext;

  afterEach(async () => {
    await ctx.cleanup();
  });

  test("successful compile with mock AI exits 0", async () => {
    ctx = await createTestContext();
    const result = await ctx.run(["compile"]);

    expect(result.exitCode).toBe(0);
    // Output files should exist
    expect(existsSync(join(ctx.dir, "dist/react/tokens/tokens.css"))).toBe(
      true,
    );
    expect(existsSync(join(ctx.dir, "dist/react/components"))).toBe(true);
    // Summary line
    expect(result.stdout).toContain("Compiled");
    expect(result.stdout).toContain("succeeded");
  });

  test("--json streams valid NDJSON", async () => {
    ctx = await createTestContext();
    const result = await ctx.run(["compile", "--json"]);

    expect(result.exitCode).toBe(0);
    const events = parseNDJSON<{ type: string }>(result.stdout);
    expect(events.length).toBeGreaterThan(0);

    // Should have lifecycle events
    const types = events.map((e) => e.type);
    expect(types).toContain("build:start");
    expect(types).toContain("tokens:resolved");
    expect(types).toContain("component:done");
    expect(types).toContain("build:done");

    // Each line is valid JSON
    for (const event of events) {
      expect(event.type).toBeString();
    }
  });

  test("--dry-run skips file writes", async () => {
    ctx = await createTestContext();
    const result = await ctx.run(["compile", "--dry-run"]);

    expect(result.exitCode).toBe(0);
    expect(result.stdout).toContain("Compiled");
    // dist directory should NOT exist
    expect(existsSync(join(ctx.dir, "dist"))).toBe(false);
  });

  test("--concurrency 0 crashes gracefully", async () => {
    ctx = await createTestContext();
    const result = await ctx.run(["compile", "--concurrency", "0"]);

    // concurrency 0 causes a runtime error caught by the CLI
    expect(result.exitCode).not.toBe(0);
  });

  test("--timeout abc produces warning", async () => {
    ctx = await createTestContext();
    const result = await ctx.run(["compile", "--timeout", "abc"]);

    // NaN timeout gets coerced — command still runs but warns
    // Bun/Node emits a TimeoutNaNWarning to stderr
    expect(result.stderr).toContain("NaN");
  });

  test("no config exits non-zero with error", async () => {
    ctx = await createBareContext();
    const result = await ctx.run(["compile"]);

    // configError uses code S004 — compile catches S-prefix errors as SPEC_ERROR (2)
    expect(result.exitCode).toBe(2);
    expect(result.stderr).toContain("Config file not found");
  });

  test("unknown target compiles 0 components", async () => {
    ctx = await createTestContext();
    const result = await ctx.run(["compile", "--target", "vue"]);

    expect(result.exitCode).toBe(0);
    expect(result.stdout).toContain("Compiled 0 components");
  });

  test("unknown component compiles 0 components", async () => {
    ctx = await createTestContext();
    const result = await ctx.run(["compile", "--component", "NonExistent"]);

    expect(result.exitCode).toBe(0);
    expect(result.stdout).toContain("Compiled 0 components");
  });
});
