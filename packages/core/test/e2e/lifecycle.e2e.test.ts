/**
 * lifecycle.e2e.test.ts — Full user journey E2E test.
 *
 * Exercises: init -> validate -> compile -> status -> lock -> compile -> unlock -> compile -> export -> import
 */

import { afterEach, describe, expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { createBareContext, parseJSON, type TestContext } from "./helpers";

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

describe("e2e: full lifecycle", () => {
  let ctx: TestContext;

  afterEach(async () => {
    await ctx.cleanup();
  });

  test("init -> validate -> compile -> status -> lock -> compile -> unlock -> compile -> export -> import", async () => {
    ctx = await createBareContext();

    // 1. INIT
    const init = await ctx.run(["init", "lifecycle-ds", "--no-interactive"]);
    expect(init.exitCode).toBe(0);
    expect(existsSync(join(ctx.dir, "stitch.config.yaml"))).toBe(true);

    // 2. VALIDATE
    const validate = await ctx.run(["validate", "--json"]);
    expect(validate.exitCode).toBe(0);
    const valSummary = parseJSON<{ valid: boolean }>(validate.stdout);
    expect(valSummary.valid).toBe(true);

    // 3. COMPILE
    const compile1 = await ctx.run(["compile"]);
    expect(compile1.exitCode).toBe(0);
    expect(compile1.stdout).toContain("succeeded");
    expect(existsSync(join(ctx.dir, "dist/react/tokens/tokens.css"))).toBe(
      true,
    );

    // 4. STATUS — should show compiled components
    const status1 = await ctx.run(["status", "--json"]);
    expect(status1.exitCode).toBe(0);
    const s1 = parseJSON<StatusResult>(status1.stdout);
    expect(s1.components.length).toBeGreaterThan(0);
    const btn1 = s1.components.find((c) => c.name === "Button");
    expect(btn1).toBeDefined();
    expect(btn1!.targets[0]!.cached).toBe(true);
    expect(btn1!.targets[0]!.compiledAt).toBeDefined();

    // 5. LOCK Button
    const lock = await ctx.run(["lock", "Button"]);
    expect(lock.exitCode).toBe(0);

    // 6. COMPILE again — Button should be locked (not recompiled)
    const compile2 = await ctx.run(["compile", "--json"]);
    expect(compile2.exitCode).toBe(0);
    const events2 = compile2.stdout
      .trim()
      .split("\n")
      .filter((l) => l.trim())
      .map(
        (l) =>
          JSON.parse(l) as {
            type: string;
            result?: { component: string; status: string };
          },
      );
    const buttonDone = events2.find(
      (e) => e.type === "component:done" && e.result?.component === "Button",
    );
    expect(buttonDone).toBeDefined();
    expect(buttonDone!.result!.status).toBe("locked");

    // 7. UNLOCK Button
    const unlock = await ctx.run(["unlock", "Button"]);
    expect(unlock.exitCode).toBe(0);

    // 8. COMPILE again — Button should be cached (not locked)
    const compile3 = await ctx.run(["compile", "--json"]);
    expect(compile3.exitCode).toBe(0);
    const events3 = compile3.stdout
      .trim()
      .split("\n")
      .filter((l) => l.trim())
      .map(
        (l) =>
          JSON.parse(l) as {
            type: string;
            result?: { component: string; status: string };
          },
      );
    const buttonDone3 = events3.find(
      (e) => e.type === "component:done" && e.result?.component === "Button",
    );
    expect(buttonDone3).toBeDefined();
    expect(buttonDone3!.result!.status).toBe("cached");

    // 9. EXPORT state
    const exportPath = join(ctx.dir, "test-export.json");
    const stateExport = await ctx.run(["state", "export", "-o", exportPath]);
    expect(stateExport.exitCode).toBe(0);
    expect(stateExport.stdout).toContain("Exported");
    expect(existsSync(exportPath)).toBe(true);

    // 10. IMPORT state
    const stateImport = await ctx.run(["state", "import", exportPath]);
    expect(stateImport.exitCode).toBe(0);
    expect(stateImport.stdout).toContain("Imported");
  });
});
