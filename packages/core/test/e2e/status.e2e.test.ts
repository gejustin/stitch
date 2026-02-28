/**
 * status.e2e.test.ts — E2E tests for `stitch status`.
 */

import { afterEach, describe, expect, test } from "bun:test";
import {
  createTestContext,
  parseJSON,
  type TestContext,
} from "./helpers";

interface StatusResult {
  components: Array<{
    name: string;
    targets: Array<{
      target: string;
      artifacts: {
        component: { locked: boolean };
        stories: { locked: boolean };
      };
      cached: boolean;
      specChanged: boolean;
      compiledAt?: string;
    }>;
  }>;
}

describe("e2e: status", () => {
  let ctx: TestContext;

  afterEach(async () => {
    await ctx.cleanup();
  });

  test("status shows components after init", async () => {
    ctx = await createTestContext();
    const result = await ctx.run(["status"]);

    expect(result.exitCode).toBe(0);
    // Should list component names from init scaffolding
    expect(result.stdout).toContain("Button");
    expect(result.stdout).toContain("Card");
  });

  test("--json outputs parseable JSON", async () => {
    ctx = await createTestContext();
    const result = await ctx.run(["status", "--json"]);

    expect(result.exitCode).toBe(0);
    const status = parseJSON<StatusResult>(result.stdout);

    expect(status.components).toBeArray();
    expect(status.components.length).toBeGreaterThan(0);

    for (const comp of status.components) {
      expect(comp.name).toBeString();
      expect(comp.targets).toBeArray();
      for (const target of comp.targets) {
        expect(target.target).toBeString();
        expect(typeof target.cached).toBe("boolean");
        expect(typeof target.specChanged).toBe("boolean");
      }
    }
  });

  test("--target filters results", async () => {
    ctx = await createTestContext();
    const result = await ctx.run(["status", "--json", "--target", "react"]);

    // Should still return results (react is a valid target)
    expect(result.exitCode).toBe(0);
    const status = parseJSON<StatusResult>(result.stdout);
    expect(status.components).toBeArray();
    expect(status.components.length).toBeGreaterThan(0);
  });

  test("status reflects lock state", async () => {
    ctx = await createTestContext();
    // Compile first to create state
    await ctx.run(["compile"]);
    // Lock Button
    await ctx.run(["lock", "Button"]);

    const result = await ctx.run(["status", "--json"]);
    expect(result.exitCode).toBe(0);

    const status = parseJSON<StatusResult>(result.stdout);
    const button = status.components.find((c) => c.name === "Button");
    expect(button).toBeDefined();

    const reactTarget = button!.targets.find((t) => t.target === "react");
    expect(reactTarget).toBeDefined();
    expect(reactTarget!.artifacts.component.locked).toBe(true);
  });
});
