import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { StitchDiagnostic } from "../../src/core/errors";
import { StateManager } from "../../src/core/state";
import type { BuildState, BuildStateV1 } from "../../src/types";

function makeTmpDir(): string {
  const dir = join(
    tmpdir(),
    `stitch-state-test-${Date.now()}-${Math.random().toString(36).slice(2)}`,
  );
  mkdirSync(dir, { recursive: true });
  return dir;
}

/** Helper: create a v2 BuildState for tests */
function makeV2State(overrides?: Partial<BuildState>): BuildState {
  return {
    version: 2,
    components: {},
    ...overrides,
  };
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
    test("returns default v2 state when no file exists", async () => {
      const state = await mgr.load();
      expect(state).toEqual({ version: 2, components: {} });
    });

    test("returns saved state after save()", async () => {
      const state: BuildState = {
        version: 2,
        components: {
          Button: {
            specHash: "abc123",
            targets: {
              react: {
                artifacts: {
                  component: { hash: "def456", locked: false },
                  stories: { hash: "ghi789", locked: false },
                },
                cacheKey: "key1",
                history: [],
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
      await mgr.save(makeV2State());
      expect(existsSync(stateDir)).toBe(true);
      expect(existsSync(join(stateDir, "state.json"))).toBe(true);
    });

    test("atomic write — no tmp file lingers", async () => {
      await mgr.save(makeV2State());
      expect(existsSync(join(stateDir, "state.json.tmp"))).toBe(false);
      expect(existsSync(join(stateDir, "state.json"))).toBe(true);
    });
  });

  // ─── v1 → v2 migration ────────────────────────────────────

  describe("migration", () => {
    test("auto-migrates v1 state to v2 on load", async () => {
      mkdirSync(stateDir, { recursive: true });

      const v1: BuildStateV1 = {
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
      };

      writeFileSync(join(stateDir, "state.json"), JSON.stringify(v1));

      const loaded = await mgr.load();

      // Should be v2
      expect(loaded.version).toBe(2);
      const ts = loaded.components["Button"]!.targets["react"]!;
      expect(ts.cacheKey).toBe("key1");
      expect(ts.history).toEqual([]);
      expect(ts.compiledAt).toBe("2026-01-01T00:00:00Z");

      // Component artifact gets v1's outputHash and locked state
      expect(ts.artifacts.component.hash).toBe("def");
      expect(ts.artifacts.component.locked).toBe(true);
      expect(ts.artifacts.component.lockedAt).toBe("2026-01-01T00:00:00Z");

      // Stories artifact defaults to unlocked
      expect(ts.artifacts.stories.hash).toBe("");
      expect(ts.artifacts.stories.locked).toBe(false);
    });

    test("migration persists v2 state to disk", async () => {
      mkdirSync(stateDir, { recursive: true });

      const v1: BuildStateV1 = {
        version: 1,
        components: {},
      };

      writeFileSync(join(stateDir, "state.json"), JSON.stringify(v1));

      await mgr.load();

      // Second load should read v2 directly
      const raw = JSON.parse(
        await Bun.file(join(stateDir, "state.json")).text(),
      );
      expect(raw.version).toBe(2);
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

  // ─── per-artifact lock/unlock ──────────────────────────────

  describe("lockComponent", () => {
    test("locks all artifacts by default", async () => {
      await mgr.save({
        version: 2,
        components: {
          Button: {
            specHash: "abc",
            targets: {
              react: {
                artifacts: {
                  component: { hash: "def", locked: false },
                  stories: { hash: "ghi", locked: false },
                },
                cacheKey: "key1",
                history: [],
                compiledAt: "2026-01-01T00:00:00Z",
              },
            },
          },
        },
      });

      await mgr.lockComponent("Button", "react");

      expect(await mgr.isArtifactLocked("Button", "react", "component")).toBe(
        true,
      );
      expect(await mgr.isArtifactLocked("Button", "react", "stories")).toBe(
        true,
      );
      expect(await mgr.isFullyLocked("Button", "react")).toBe(true);
    });

    test("locks specific artifact only", async () => {
      await mgr.save({
        version: 2,
        components: {
          Button: {
            specHash: "abc",
            targets: {
              react: {
                artifacts: {
                  component: { hash: "def", locked: false },
                  stories: { hash: "ghi", locked: false },
                },
                cacheKey: "key1",
                history: [],
                compiledAt: "2026-01-01T00:00:00Z",
              },
            },
          },
        },
      });

      await mgr.lockComponent("Button", "react", "component");

      expect(await mgr.isArtifactLocked("Button", "react", "component")).toBe(
        true,
      );
      expect(await mgr.isArtifactLocked("Button", "react", "stories")).toBe(
        false,
      );
      expect(await mgr.isFullyLocked("Button", "react")).toBe(false);
    });

    test("unlocks specific artifact only", async () => {
      await mgr.save({
        version: 2,
        components: {
          Button: {
            specHash: "abc",
            targets: {
              react: {
                artifacts: {
                  component: {
                    hash: "def",
                    locked: true,
                    lockedAt: "2026-01-01T00:00:00Z",
                  },
                  stories: {
                    hash: "ghi",
                    locked: true,
                    lockedAt: "2026-01-01T00:00:00Z",
                  },
                },
                cacheKey: "key1",
                history: [],
                compiledAt: "2026-01-01T00:00:00Z",
              },
            },
          },
        },
      });

      await mgr.unlockComponent("Button", "react", "stories");

      expect(await mgr.isArtifactLocked("Button", "react", "component")).toBe(
        true,
      );
      expect(await mgr.isArtifactLocked("Button", "react", "stories")).toBe(
        false,
      );
    });

    test("lockComponent without target locks all targets", async () => {
      await mgr.save({
        version: 2,
        components: {
          Card: {
            specHash: "xyz",
            targets: {
              react: {
                artifacts: {
                  component: { hash: "a", locked: false },
                  stories: { hash: "b", locked: false },
                },
                cacheKey: "k1",
                history: [],
                compiledAt: "2026-01-01T00:00:00Z",
              },
            },
          },
        },
      });

      await mgr.lockComponent("Card");
      expect(await mgr.isFullyLocked("Card", "react")).toBe(true);
    });

    test("isLocked returns true only when fully locked", async () => {
      await mgr.save({
        version: 2,
        components: {
          Button: {
            specHash: "abc",
            targets: {
              react: {
                artifacts: {
                  component: { hash: "def", locked: true },
                  stories: { hash: "ghi", locked: false },
                },
                cacheKey: "key1",
                history: [],
                compiledAt: "2026-01-01T00:00:00Z",
              },
            },
          },
        },
      });

      // isLocked (back-compat) = isFullyLocked
      expect(await mgr.isLocked("Button", "react")).toBe(false);
    });
  });

  // ─── getLockedArtifacts ────────────────────────────────────

  describe("getLockedArtifacts", () => {
    test("returns locked artifact kinds", async () => {
      await mgr.save({
        version: 2,
        components: {
          Button: {
            specHash: "abc",
            targets: {
              react: {
                artifacts: {
                  component: { hash: "def", locked: true },
                  stories: { hash: "ghi", locked: false },
                },
                cacheKey: "key1",
                history: [],
                compiledAt: "2026-01-01T00:00:00Z",
              },
            },
          },
        },
      });

      const locked = await mgr.getLockedArtifacts("Button", "react");
      expect(locked).toEqual(["component"]);
    });

    test("returns empty for unknown component", async () => {
      const locked = await mgr.getLockedArtifacts("Nope", "react");
      expect(locked).toEqual([]);
    });
  });

  // ─── rollback ─────────────────────────────────────────────

  describe("rollback", () => {
    test("swaps cacheKey with history[0] and unlocks", async () => {
      await mgr.save({
        version: 2,
        components: {
          Button: {
            specHash: "abc",
            targets: {
              react: {
                artifacts: {
                  component: {
                    hash: "def",
                    locked: true,
                    lockedAt: "2026-01-01T00:00:00Z",
                  },
                  stories: {
                    hash: "ghi",
                    locked: true,
                    lockedAt: "2026-01-01T00:00:00Z",
                  },
                },
                cacheKey: "current-key",
                history: ["prev-key", "old-key"],
                compiledAt: "2026-01-01T00:00:00Z",
              },
            },
          },
        },
      });

      await mgr.withLock(async (state) => {
        const ts = state.components["Button"]!.targets["react"]!;
        const restored = mgr.rollback(ts);
        expect(restored).toBe("prev-key");
        expect(ts.cacheKey).toBe("prev-key");
        // Current key pushed to history[0], old key preserved
        expect(ts.history[0]).toBe("current-key");
        expect(ts.history[1]).toBe("old-key");
        // All artifacts unlocked
        expect(ts.artifacts.component.locked).toBe(false);
        expect(ts.artifacts.stories.locked).toBe(false);
      });
    });

    test("returns null when no history", async () => {
      await mgr.save({
        version: 2,
        components: {
          Button: {
            specHash: "abc",
            targets: {
              react: {
                artifacts: {
                  component: { hash: "def", locked: false },
                  stories: { hash: "", locked: false },
                },
                cacheKey: "current-key",
                history: [],
                compiledAt: "2026-01-01T00:00:00Z",
              },
            },
          },
        },
      });

      await mgr.withLock(async (state) => {
        const ts = state.components["Button"]!.targets["react"]!;
        const restored = mgr.rollback(ts);
        expect(restored).toBeNull();
      });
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
        version: 2,
        components: {
          Button: {
            specHash: "abc",
            targets: {
              react: {
                artifacts: {
                  component: { hash: "def", locked: false },
                  stories: { hash: "ghi", locked: false },
                },
                cacheKey: "key1",
                history: [],
                compiledAt: "2026-01-01T00:00:00Z",
              },
            },
          },
        },
      });

      await mgr.lockComponent("Button", "react");
      const cs = await mgr.getComponentState("Button");
      expect(cs).toBeDefined();
      expect(cs?.targets["react"]!.artifacts.component.locked).toBe(true);
      expect(cs?.targets["react"]!.artifacts.component.lockedAt).toBeDefined();
    });
  });

  // ─── history ──────────────────────────────────────────────

  describe("pushHistory", () => {
    test("pushes cacheKey to front, caps at 5", async () => {
      await mgr.save({
        version: 2,
        components: {
          Button: {
            specHash: "abc",
            targets: {
              react: {
                artifacts: {
                  component: { hash: "def", locked: false },
                  stories: { hash: "", locked: false },
                },
                cacheKey: "key-6",
                history: ["key-5", "key-4", "key-3", "key-2", "key-1"],
                compiledAt: "2026-01-01T00:00:00Z",
              },
            },
          },
        },
      });

      await mgr.withLock(async (state) => {
        const ts = state.components["Button"]!.targets["react"]!;
        mgr.pushHistory(ts);
        // key-6 pushed to front, key-1 dropped (max 5)
        expect(ts.history).toEqual([
          "key-6",
          "key-5",
          "key-4",
          "key-3",
          "key-2",
        ]);
      });
    });
  });
});
