/**
 * cache.ts — Cache store for compiled component outputs.
 * Persists CacheEntry as JSON at <cacheDir>/<cacheKey>.json.
 * Uses hasher.ts for all hashing. Node-compatible fs APIs.
 */

import { existsSync } from "node:fs";
import { mkdir, readFile, readdir, unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { CacheEntry, CacheKeyInputs, FileOutput } from "../types.js";
import { hash } from "./hasher.js";

export class CacheStore {
  constructor(private readonly cacheDir: string) {}

  private path(cacheKey: string): string {
    // Prevent path traversal — cache keys must be hex-only (sha256 output)
    if (!/^[a-f0-9]+$/.test(cacheKey)) {
      throw new Error(`invalid cache key: ${cacheKey}`);
    }
    return join(this.cacheDir, `${cacheKey}.json`);
  }

  async get(cacheKey: string): Promise<CacheEntry | null> {
    const filePath = this.path(cacheKey);
    try {
      if (!existsSync(filePath)) return null;
      const text = await readFile(filePath, "utf-8");
      return JSON.parse(text) as CacheEntry;
    } catch {
      console.error(`[stitch] corrupt cache entry: ${filePath} — deleting`);
      try {
        await unlink(filePath);
      } catch {
        // already removed — fine
      }
      return null;
    }
  }

  async set(cacheKey: string, files: FileOutput[]): Promise<void> {
    if (!existsSync(this.cacheDir)) {
      await mkdir(this.cacheDir, { recursive: true });
    }

    const entry: CacheEntry = {
      cacheKey,
      files,
      createdAt: new Date().toISOString(),
    };

    await writeFile(
      this.path(cacheKey),
      JSON.stringify(entry, null, "\t"),
      "utf-8",
    );
  }

  async has(cacheKey: string): Promise<boolean> {
    return existsSync(this.path(cacheKey));
  }

  async clear(): Promise<void> {
    if (!existsSync(this.cacheDir)) return;

    const entries = await readdir(this.cacheDir);
    const removals = entries
      .filter((name) => name.endsWith(".json"))
      .map((name) => unlink(join(this.cacheDir, name)));

    await Promise.all(removals);
  }
}

/**
 * Compute deterministic cache key from inputs.
 * Formula: sha256(specHash + tokensHash + promptHash + modelId + configHash + sorted(depHashes).join(""))
 */
export function computeCacheKey(inputs: CacheKeyInputs): string {
  const sortedDeps = [...inputs.depHashes].sort();
  return hash(
    inputs.specHash,
    inputs.tokensHash,
    inputs.promptHash,
    inputs.modelId,
    inputs.configHash,
    ...sortedDeps,
  );
}
