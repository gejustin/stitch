import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { StitchDiagnostic } from "../../src/core/errors";
import { StateManager } from "../../src/core/state";
import type { BuildState } from "../../src/types";

function makeTmpDir(): string {
  const dir = join(
    tmpdir(),
    `stitch-state-test-${Date.now()}-${Math.random().toString(36).slice(2)}`,
  );
  mkdirSync(dir, { recursive: true });
  return dir;
}

describe("StateManager", () => {
  let tmpDir: string;
  let stateDir: string;
  let mgr: StateManager;

  beforeEach(() => {
    tmpDir = makeTmpDir();
    stateDir = join(tmpDir, ".stitch");
    mgr = new StateManager(stateDir);
  });

  afterEach(() => {
    rmSync(tmpDir, { recursive: true, force: true });
  });

  // ─── load / save ──────────────────────────────────────────

  describe("load", () => {
    test("returns default state when no file exists", async () => {
      const state = await mgr.load();
      expect(state).toEqual({ version: 1, components: {} });
    });

    test("returns saved state after save()", async () => {
      const state: BuildState = {
        version: 1,
        components: {
          Button: {
            specHash: "abc123",
            targets: {
              react: {
                outputHash: "def456",
                cacheKey: "key1",
                locked: false,
                compiledAt: "2026-01-01T00:00:00Z",
              },
            },
          },
        },
      };
      await mgr.save(state);
      const loaded = await mgr.load();
      expect(loaded).toEqual(state);
    });

    test("corrupted state file throws stateCorrupted", async () => {
      mkdirSync(stateDir, { recursive: true });
      writeFileSync(join(stateDir, "state.json"), "{{not json}}");
      try {
        await mgr.load();
        expect(true).toBe(false); // should not reach
      } catch (e) {
        expect(e).toBeInstanceOf(StitchDiagnostic);
        expect((e as StitchDiagnostic).code).toBe("X002");
      }
    });
  });

  describe("save", () => {
    test("creates directory if missing", async () => {
      expect(existsSync(stateDir)).toBe(false);
      await mgr.save({ version: 1, components: {} });
      expect(existsSync(stateDir)).toBe(true);
      expect(existsSync(join(stateDir, "state.json"))).toBe(true);
    });

    test("atomic write — no tmp file lingers", async () => {
      await mgr.save({ version: 1, components: {} });
      expect(existsSync(join(stateDir, "state.json.tmp"))).toBe(false);
      expect(existsSync(join(stateDir, "state.json"))).toBe(true);
    });
  });

  // ─── withLock ─────────────────────────────────────────────

  describe("withLock", () => {
    test("acquires and releases lock", async () => {
      const lockPath = join(stateDir, "state.lock");
      let lockExistedDuring = false;

      await mgr.withLock(async () => {
        lockExistedDuring = existsSync(lockPath);
      });

      expect(lockExistedDuring).toBe(true);
      expect(existsSync(lockPath)).toBe(false);
    });

    test("lock file removed after operation", async () => {
      const lockPath = join(stateDir, "state.lock");
      await mgr.withLock(async () => {});
      expect(existsSync(lockPath)).toBe(false);
    });

    test("lock file removed even on error", async () => {
      const lockPath = join(stateDir, "state.lock");
      try {
        await mgr.withLock(async () => {
          throw new Error("boom");
        });
      } catch {
        // expected
      }
      expect(existsSync(lockPath)).toBe(false);
    });

    test("stale lock (>30s) is removed and reacquired", async () => {
      mkdirSync(stateDir, { recursive: true });
      const lockPath = join(stateDir, "state.lock");

      // Create a lock file with mtime 60s in the past
      writeFileSync(lockPath, String(process.pid), { flag: "w" });
      const past = new Date(Date.now() - 60_000);
      const { utimesSync } = await import("node:fs");
      utimesSync(lockPath, past, past);

      let executed = false;
      await mgr.withLock(async () => {
        executed = true;
      });

      expect(executed).toBe(true);
      expect(existsSync(lockPath)).toBe(false);
    });
  });

  // ─── lockComponent / unlockComponent / isLocked ───────────

  describe("lockComponent", () => {
    test("lockComponent + isLocked returns true", async () => {
      // Set up component state first
      await mgr.save({
        version: 1,
        components: {
          Button: {
            specHash: "abc",
            targets: {
              react: {
                outputHash: "def",
                cacheKey: "key1",
                locked: false,
                compiledAt: "2026-01-01T00:00:00Z",
              },
            },
          },
        },
      });

      await mgr.lockComponent("Button", "react");
      expect(await mgr.isLocked("Button", "react")).toBe(true);
    });

    test("unlockComponent + isLocked returns false", async () => {
      await mgr.save({
        version: 1,
        components: {
          Button: {
            specHash: "abc",
            targets: {
              react: {
                outputHash: "def",
                cacheKey: "key1",
                locked: true,
                lockedAt: "2026-01-01T00:00:00Z",
                compiledAt: "2026-01-01T00:00:00Z",
              },
            },
          },
        },
      });

      await mgr.unlockComponent("Button", "react");
      expect(await mgr.isLocked("Button", "react")).toBe(false);
    });

    test("lockComponent without target locks all existing targets", async () => {
      await mgr.save({
        version: 1,
        components: {
          Card: {
            specHash: "xyz",
            targets: {
              react: {
                outputHash: "a",
                cacheKey: "k1",
                locked: false,
                compiledAt: "2026-01-01T00:00:00Z",
              },
              storybook: {
                outputHash: "b",
                cacheKey: "k2",
                locked: false,
                compiledAt: "2026-01-01T00:00:00Z",
              },
            },
          },
        },
      });

      await mgr.lockComponent("Card");
      expect(await mgr.isLocked("Card", "react")).toBe(true);
      expect(await mgr.isLocked("Card", "storybook")).toBe(true);
    });
  });

  // ─── getComponentState ────────────────────────────────────

  describe("getComponentState", () => {
    test("returns undefined for unknown component", async () => {
      const result = await mgr.getComponentState("NonExistent");
      expect(result).toBeUndefined();
    });

    test("returns state after lockComponent", async () => {
      await mgr.save({
        version: 1,
        components: {
          Button: {
            specHash: "abc",
            targets: {
              react: {
                outputHash: "def",
                cacheKey: "key1",
                locked: false,
                compiledAt: "2026-01-01T00:00:00Z",
              },
            },
          },
        },
      });

      await mgr.lockComponent("Button", "react");
      const cs = await mgr.getComponentState("Button");
      expect(cs).toBeDefined();
      expect(cs?.targets["react"]!.locked).toBe(true);
      expect(cs?.targets["react"]!.lockedAt).toBeDefined();
    });
  });
});
