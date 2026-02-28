/**
 * hasher.ts — Deterministic hashing for cache keys, specs, and file content.
 * All hashing in Stitch flows through here. SHA-256, hex output.
 */

import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";

/** SHA-256 of concatenated inputs. Returns 64-char hex string. */
export function hash(...inputs: string[]): string {
  return createHash("sha256").update(inputs.join("\0")).digest("hex");
}

/** SHA-256 of file content. Returns 64-char hex string. */
export async function hashFile(path: string): Promise<string> {
  const content = await readFile(path, "utf-8");
  return hash(content);
}

/**
 * Deterministic hash of any value. Key-order independent for objects.
 * Recursively sorts object keys before serializing.
 */
export function hashObject(obj: unknown): string {
  return hash(stableStringify(obj));
}

/** Deterministic JSON serialization with sorted keys at every level. */
function stableStringify(value: unknown): string {
  if (value === null || value === undefined) {
    return JSON.stringify(value);
  }

  if (Array.isArray(value)) {
    const items = value.map((item) => stableStringify(item));
    return `[${items.join(",")}]`;
  }

  if (typeof value === "object") {
    const sorted = Object.keys(value as Record<string, unknown>)
      .sort()
      .map((key) => {
        const v = (value as Record<string, unknown>)[key];
        return `${JSON.stringify(key)}:${stableStringify(v)}`;
      });
    return `{${sorted.join(",")}}`;
  }

  return JSON.stringify(value);
}
