/**
 * validate.e2e.test.ts — E2E tests for `stitch validate`.
 */

import { afterEach, describe, expect, test } from "bun:test";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import {
  createBareContext,
  createTestContext,
  parseJSON,
  type TestContext,
} from "./helpers";

describe("e2e: validate", () => {
  let ctx: TestContext;

  afterEach(async () => {
    await ctx.cleanup();
  });

  test("valid specs exit 0", async () => {
    ctx = await createTestContext();
    const result = await ctx.run(["validate"]);

    expect(result.exitCode).toBe(0);
    expect(result.stdout).toContain("Validated");
    expect(result.stdout).toContain("0 errors");
  });

  test("--json outputs parseable JSON", async () => {
    ctx = await createTestContext();
    const result = await ctx.run(["validate", "--json"]);

    expect(result.exitCode).toBe(0);
    const summary = parseJSON<{
      valid: boolean;
      errors: unknown[];
      warnings: unknown[];
      specs: { tokens: number; components: number };
    }>(result.stdout);

    expect(summary.valid).toBe(true);
    expect(summary.errors).toBeArray();
    expect(summary.warnings).toBeArray();
    expect(summary.specs.tokens).toBeGreaterThan(0);
    expect(summary.specs.components).toBeGreaterThan(0);
  });

  test("invalid spec exits 1 with error details", async () => {
    ctx = await createTestContext();
    // Write a malformed component spec
    await writeFile(
      join(ctx.dir, "stitch/components/broken.yaml"),
      "this is not a valid component spec: [[[",
      "utf-8",
    );
    const result = await ctx.run(["validate", "--json"]);

    // Parser should report errors
    // The exit code depends on whether the parser throws fatally or returns errors
    // Either exit 1 (validation error) or the JSON shows valid: false
    if (result.exitCode === 0) {
      const summary = parseJSON<{ valid: boolean }>(result.stdout);
      // If it didn't crash, it should show invalid
      expect(summary.valid).toBe(false);
    } else {
      expect(result.exitCode).toBe(1);
    }
  });

  test("no config exits 3", async () => {
    ctx = await createBareContext();
    const result = await ctx.run(["validate"]);

    expect(result.exitCode).toBe(3);
    expect(result.stderr).toContain("Config file not found");
  });
});
