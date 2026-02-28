/**
 * state.ts — Build state persistence with file locking.
 *
 * Atomic writes (tmp + rename) prevent corruption.
 * Exclusive file creation prevents concurrent access.
 * Auto-migrates v1 → v2 on load.
 */

import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type {
  ArtifactKind,
  BuildState,
  BuildStateV1,
  ComponentState,
  TargetState,
  TargetStateV1,
} from "../types.js";
import { stateCorrupted, stateLockConflict } from "./errors.js";

const STATE_FILE = "state.json";
const STATE_TMP = "state.json.tmp";
const LOCK_DIR = "state.lock";
const LOCK_PID_FILE = "pid";
const STALE_LOCK_MS = 30_000;
const MAX_LOCK_WAIT_MS = 10_000;
const INITIAL_BACKOFF_MS = 100;
const MAX_HISTORY = 5;

const DEFAULT_STATE: BuildState = { version: 2, components: {} };

export class StateManager {
  private readonly statePath: string;
  private readonly tmpPath: string;
  private readonly lockPath: string;
  private cachedState: BuildState | null = null;

  constructor(private readonly stateDir: string) {
    this.statePath = join(stateDir, STATE_FILE);
    this.tmpPath = join(stateDir, STATE_TMP);
    this.lockPath = join(stateDir, LOCK_DIR);
  }

  async load(): Promise<BuildState> {
    if (this.cachedState) {
      return structuredClone(this.cachedState);
    }

    if (!existsSync(this.statePath)) {
      return structuredClone(DEFAULT_STATE);
    }

    const raw = await readFile(this.statePath, "utf-8");
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      throw stateCorrupted(this.statePath, "invalid JSON");
    }

    const obj = parsed as { version?: number };

    // Auto-migrate v1 → v2
    if (obj.version === 1) {
      const v1 = parsed as BuildStateV1;
      const migrated = migrateV1toV2(v1);
      await this.save(migrated);
      return migrated;
    }

    if (obj.version === 2) {
      this.cachedState = parsed as BuildState;
      return structuredClone(this.cachedState);
    }

    throw stateCorrupted(
      this.statePath,
      `unknown state version: ${obj.version}`,
    );
  }

  async save(state: BuildState): Promise<void> {
    mkdirSync(this.stateDir, { recursive: true });
    const data = JSON.stringify(state, null, "\t");
    await writeFile(this.tmpPath, data, "utf-8");
    renameSync(this.tmpPath, this.statePath);
    this.cachedState = null;
  }

  async withLock<T>(fn: (state: BuildState) => Promise<T>): Promise<T> {
    await this.acquireLock();
    try {
      const state = await this.load();
      const result = await fn(state);
      await this.save(state);
      return result;
    } finally {
      this.releaseLock();
    }
  }

  // ─── Per-artifact lock/unlock ──────────────────────────────

  async lockComponent(
    name: string,
    target?: string,
    artifact?: ArtifactKind,
  ): Promise<void> {
    await this.withLock(async (state) => {
      const key = findComponentKey(state, name);
      if (!key) return;
      const comp = state.components[key]!;

      const now = new Date().toISOString();
      const targets = target ? [target] : Object.keys(comp.targets);

      for (const t of targets) {
        const ts = comp.targets[t];
        if (!ts) continue;

        const kinds: ArtifactKind[] = artifact
          ? [artifact]
          : (Object.keys(ts.artifacts) as ArtifactKind[]);

        for (const kind of kinds) {
          const art = ts.artifacts[kind];
          if (art) {
            art.locked = true;
            art.lockedAt = now;
          }
        }
      }
    });
  }

  async unlockComponent(
    name: string,
    target?: string,
    artifact?: ArtifactKind,
  ): Promise<void> {
    await this.withLock(async (state) => {
      const key = findComponentKey(state, name);
      if (!key) return;
      const comp = state.components[key]!;

      const targets = target ? [target] : Object.keys(comp.targets);

      for (const t of targets) {
        const ts = comp.targets[t];
        if (!ts) continue;

        const kinds: ArtifactKind[] = artifact
          ? [artifact]
          : (Object.keys(ts.artifacts) as ArtifactKind[]);

        for (const kind of kinds) {
          const art = ts.artifacts[kind];
          if (art) {
            art.locked = false;
            delete art.lockedAt;
          }
        }
      }
    });
  }

  /** True only when ALL artifacts for this target are locked */
  async isFullyLocked(name: string, target: string): Promise<boolean> {
    const state = await this.load();
    const key = findComponentKey(state, name);
    const ts = key ? state.components[key]?.targets[target] : undefined;
    if (!ts) return false;
    return Object.values(ts.artifacts).every((a) => a.locked);
  }

  /** Check if a specific artifact is locked */
  async isArtifactLocked(
    name: string,
    target: string,
    artifact: ArtifactKind,
  ): Promise<boolean> {
    const state = await this.load();
    const key = findComponentKey(state, name);
    const ts = key ? state.components[key]?.targets[target] : undefined;
    return ts?.artifacts[artifact]?.locked ?? false;
  }

  /** Back-compat: true if ALL artifacts locked */
  async isLocked(name: string, target: string): Promise<boolean> {
    return this.isFullyLocked(name, target);
  }

  /** Get locked artifact kinds for a target */
  async getLockedArtifacts(
    name: string,
    target: string,
  ): Promise<ArtifactKind[]> {
    const state = await this.load();
    const key = findComponentKey(state, name);
    const ts = key ? state.components[key]?.targets[target] : undefined;
    if (!ts) return [];
    return (
      Object.entries(ts.artifacts) as [ArtifactKind, { locked: boolean }][]
    )
      .filter(([, a]) => a.locked)
      .map(([k]) => k);
  }

  async getComponentState(name: string): Promise<ComponentState | undefined> {
    const state = await this.load();
    const key = findComponentKey(state, name);
    return key ? state.components[key] : undefined;
  }

  /** Push current cacheKey to history before updating */
  pushHistory(ts: TargetState): void {
    if (ts.cacheKey) {
      ts.history = [ts.cacheKey, ...ts.history].slice(0, MAX_HISTORY);
    }
  }

  /** Rollback: swap cacheKey with history[0], unlock all artifacts */
  rollback(ts: TargetState): string | null {
    if (ts.history.length === 0) return null;
    const previous = ts.history[0]!;
    ts.history = [ts.cacheKey, ...ts.history.slice(1)].slice(0, MAX_HISTORY);
    ts.cacheKey = previous;
    // Unlock all artifacts after rollback
    for (const art of Object.values(ts.artifacts)) {
      art.locked = false;
      delete art.lockedAt;
    }
    ts.compiledAt = new Date().toISOString();
    return previous;
  }

  /** Release lock unconditionally — for SIGINT cleanup */
  forceReleaseLock(): void {
    this.releaseLock();
  }

  // ─── Private ──────────────────────────────────────────────

  private async acquireLock(): Promise<void> {
    mkdirSync(this.stateDir, { recursive: true });

    const deadline = Date.now() + MAX_LOCK_WAIT_MS;
    let backoff = INITIAL_BACKOFF_MS;

    while (Date.now() < deadline) {
      try {
        // Atomic: mkdirSync throws EEXIST if dir already exists
        mkdirSync(this.lockPath);
        // Write PID for stale detection
        writeFileSync(join(this.lockPath, LOCK_PID_FILE), String(process.pid));
        return; // acquired
      } catch (err) {
        const code = (err as NodeJS.ErrnoException).code;
        if (code !== "EEXIST") throw err;

        // lock dir exists — check staleness
        if (this.isStaleLock()) {
          try {
            rmSync(this.lockPath, { recursive: true });
          } catch {
            // race: another process already removed it
          }
          continue; // retry immediately after removing stale lock
        }

        // fresh lock — backoff
        const remaining = deadline - Date.now();
        if (remaining <= 0) break;
        await sleep(Math.min(backoff, remaining));
        backoff *= 2;
      }
    }

    throw stateLockConflict(this.lockPath);
  }

  private releaseLock(): void {
    try {
      rmSync(this.lockPath, { recursive: true });
    } catch {
      // already removed — fine
    }
  }

  private isStaleLock(): boolean {
    try {
      const pidFile = join(this.lockPath, LOCK_PID_FILE);
      if (!existsSync(pidFile)) {
        // No PID file — treat as stale if lock dir is old enough
        const lockStat = statSync(this.lockPath);
        return Date.now() - lockStat.mtimeMs > STALE_LOCK_MS;
      }
      const pid = Number.parseInt(readFileSync(pidFile, "utf-8").trim(), 10);
      if (Number.isNaN(pid)) return true;
      // Check if owning process is alive
      try {
        process.kill(pid, 0);
        return false; // process alive — lock is fresh
      } catch {
        return true; // process dead — lock is stale
      }
    } catch {
      return false;
    }
  }
}

// ─── Helpers ──────────────────────────────────────────────────

/** Case-insensitive component key lookup. State stores PascalCase, CLI may pass lowercase. */
function findComponentKey(state: BuildState, name: string): string | undefined {
  if (name in state.components) return name;
  const lower = name.toLowerCase();
  return Object.keys(state.components).find((k) => k.toLowerCase() === lower);
}

// ─── Migration ────────────────────────────────────────────────

function migrateV1toV2(v1: BuildStateV1): BuildState {
  const components: Record<string, ComponentState> = {};

  for (const [name, comp] of Object.entries(v1.components)) {
    const targets: Record<string, TargetState> = {};

    for (const [targetName, ts] of Object.entries(comp.targets)) {
      targets[targetName] = migrateTargetState(ts);
    }

    components[name] = { specHash: comp.specHash, targets };
  }

  const state: BuildState = {
    version: 2,
    components,
  };
  if (v1.lastCompile) {
    state.lastCompile = v1.lastCompile;
  }
  return state;
}

function migrateTargetState(v1: TargetStateV1): TargetState {
  const componentArtifact: TargetState["artifacts"]["component"] = {
    hash: v1.outputHash,
    locked: v1.locked,
  };
  if (v1.lockedAt) {
    componentArtifact.lockedAt = v1.lockedAt;
  }

  return {
    artifacts: {
      component: componentArtifact,
      stories: {
        hash: "",
        locked: false,
      },
    },
    cacheKey: v1.cacheKey,
    history: [],
    compiledAt: v1.compiledAt,
  };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
