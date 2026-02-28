/**
 * init.e2e.test.ts — E2E tests for `stitch init`.
 */

import { afterEach, describe, expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { createBareContext, type TestContext } from "./helpers";

describe("e2e: init", () => {
  let ctx: TestContext;

  afterEach(async () => {
    await ctx.cleanup();
  });

  test("init with name creates scaffolding", async () => {
    ctx = await createBareContext();
    const result = await ctx.run([
      "init",
      "my-design-system",
      "--no-interactive",
    ]);

    expect(result.exitCode).toBe(0);
    expect(result.stdout).toContain("my-design-system");
    expect(existsSync(join(ctx.dir, "stitch.config.yaml"))).toBe(true);
    expect(existsSync(join(ctx.dir, "stitch/tokens/colors.yaml"))).toBe(true);
    expect(existsSync(join(ctx.dir, "stitch/components/button.yaml"))).toBe(
      true,
    );
    expect(existsSync(join(ctx.dir, "stitch/prompt.md"))).toBe(true);
  });

  test("init without name uses directory basename", async () => {
    ctx = await createBareContext();
    const result = await ctx.run(["init", "--no-interactive"]);

    expect(result.exitCode).toBe(0);
    // Config file should exist regardless of name
    expect(existsSync(join(ctx.dir, "stitch.config.yaml"))).toBe(true);
  });

  test("init refuses overwrite without --force", async () => {
    ctx = await createBareContext();
    // First init
    await ctx.run(["init", "test-ds", "--no-interactive"]);
    // Second init — should fail
    const result = await ctx.run(["init", "test-ds", "--no-interactive"]);

    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain("already exists");
    expect(result.stderr).toContain("--force");
  });

  test("init --force overwrites existing", async () => {
    ctx = await createBareContext();
    await ctx.run(["init", "test-ds", "--no-interactive"]);
    const result = await ctx.run([
      "init",
      "test-ds",
      "--no-interactive",
      "--force",
    ]);

    expect(result.exitCode).toBe(0);
    expect(existsSync(join(ctx.dir, "stitch.config.yaml"))).toBe(true);
  });

  test("init creates valid specs (validate passes after init)", async () => {
    ctx = await createBareContext();
    await ctx.run(["init", "test-ds", "--no-interactive"]);
    const result = await ctx.run(["validate", "--json"]);

    expect(result.exitCode).toBe(0);
    const summary = JSON.parse(result.stdout);
    expect(summary.valid).toBe(true);
    expect(summary.specs.components).toBeGreaterThan(0);
    expect(summary.specs.tokens).toBeGreaterThan(0);
  });
});
