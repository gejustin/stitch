/**
 * lock.e2e.test.ts — E2E tests for `stitch lock` / `stitch unlock`.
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
    }>;
  }>;
}

describe("e2e: lock/unlock", () => {
  let ctx: TestContext;

  afterEach(async () => {
    await ctx.cleanup();
  });

  test("lock then unlock cycle", async () => {
    ctx = await createTestContext();
    await ctx.run(["compile"]);

    // Lock
    const lockResult = await ctx.run(["lock", "Button"]);
    expect(lockResult.exitCode).toBe(0);
    expect(lockResult.stdout).toContain("Locked Button");

    // Verify locked via status
    const statusAfterLock = await ctx.run(["status", "--json"]);
    const locked = parseJSON<StatusResult>(statusAfterLock.stdout);
    const btn = locked.components.find((c) => c.name === "Button");
    expect(btn!.targets[0]!.artifacts.component.locked).toBe(true);

    // Unlock
    const unlockResult = await ctx.run(["unlock", "Button"]);
    expect(unlockResult.exitCode).toBe(0);
    expect(unlockResult.stdout).toContain("Unlocked Button");

    // Verify unlocked via status
    const statusAfterUnlock = await ctx.run(["status", "--json"]);
    const unlocked = parseJSON<StatusResult>(statusAfterUnlock.stdout);
    const btn2 = unlocked.components.find((c) => c.name === "Button");
    expect(btn2!.targets[0]!.artifacts.component.locked).toBe(false);
  });

  test("lock --all / unlock --all", async () => {
    ctx = await createTestContext();
    await ctx.run(["compile"]);

    // Lock all
    const lockAll = await ctx.run(["lock", "--all"]);
    expect(lockAll.exitCode).toBe(0);
    expect(lockAll.stdout).toContain("Locked");

    // Verify all locked
    const statusLocked = await ctx.run(["status", "--json"]);
    const lockedStatus = parseJSON<StatusResult>(statusLocked.stdout);
    for (const comp of lockedStatus.components) {
      for (const t of comp.targets) {
        expect(t.artifacts.component.locked).toBe(true);
      }
    }

    // Unlock all
    const unlockAll = await ctx.run(["unlock", "--all"]);
    expect(unlockAll.exitCode).toBe(0);
    expect(unlockAll.stdout).toContain("Unlocked");

    // Verify all unlocked
    const statusUnlocked = await ctx.run(["status", "--json"]);
    const unlockedStatus = parseJSON<StatusResult>(statusUnlocked.stdout);
    for (const comp of unlockedStatus.components) {
      for (const t of comp.targets) {
        expect(t.artifacts.component.locked).toBe(false);
      }
    }
  });

  test("lock without args errors", async () => {
    ctx = await createTestContext();
    const result = await ctx.run(["lock"]);

    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain("Specify a component name");
  });

  test("lock nonexistent component succeeds silently", async () => {
    ctx = await createTestContext();
    await ctx.run(["compile"]);
    const result = await ctx.run(["lock", "NonExistent"]);

    // Current behavior: prints "Locked NonExistent" and exits 0
    // The state manager silently ignores unknown components
    expect(result.exitCode).toBe(0);
    expect(result.stdout).toContain("Locked NonExistent");
  });

  test("lock with invalid artifact succeeds (no validation)", async () => {
    ctx = await createTestContext();
    await ctx.run(["compile"]);
    const result = await ctx.run([
      "lock",
      "Button",
      "--artifact",
      "invalid",
    ]);

    // Current behavior: the artifact kind is not validated by the CLI
    // It passes through to state manager which silently ignores invalid kinds
    expect(result.exitCode).toBe(0);
  });
});
