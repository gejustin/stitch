import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { CacheStore, computeCacheKey } from "../../src/core/cache";
import type { CacheKeyInputs, FileOutput } from "../../src/types";

const makeFiles = (...names: string[]): FileOutput[] =>
  names.map((name) => ({
    path: `components/${name}.tsx`,
    content: `export const ${name} = () => <div>${name}</div>;`,
    hash: `hash_${name}`,
  }));

const makeInputs = (overrides?: Partial<CacheKeyInputs>): CacheKeyInputs => ({
  specHash: "spec123",
  tokensHash: "tokens456",
  promptHash: "prompt789",
  modelId: "claude-sonnet-4-20250514",
  configHash: "config012",
  depHashes: ["dep_a", "dep_b"],
  ...overrides,
});

describe("CacheStore", () => {
  let cacheDir: string;
  let store: CacheStore;

  beforeEach(async () => {
    cacheDir = await mkdtemp(join(tmpdir(), "stitch-cache-test-"));
    store = new CacheStore(cacheDir);
  });

  afterEach(async () => {
    await rm(cacheDir, { recursive: true, force: true });
  });

  test("set() then get() roundtrips correctly", async () => {
    const files = makeFiles("Button", "Icon");
    await store.set("key1", files);

    const entry = await store.get("key1");
    expect(entry).not.toBeNull();
    expect(entry?.cacheKey).toBe("key1");
    expect(entry?.files).toEqual(files);
    expect(entry?.createdAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });

  test("get() returns null for missing key", async () => {
    const entry = await store.get("nonexistent");
    expect(entry).toBeNull();
  });

  test("get() returns null for corrupted file", async () => {
    const filePath = join(cacheDir, "corrupt.json");
    await Bun.write(filePath, "not valid json {{{");

    const entry = await store.get("corrupt");
    expect(entry).toBeNull();
  });

  test("has() returns true after set()", async () => {
    await store.set("exists", makeFiles("Card"));
    expect(await store.has("exists")).toBe(true);
  });

  test("has() returns false for missing key", async () => {
    expect(await store.has("nope")).toBe(false);
  });

  test("set() creates cache directory if missing", async () => {
    const nestedDir = join(cacheDir, "deep", "nested", "cache");
    const nestedStore = new CacheStore(nestedDir);

    await nestedStore.set("key", makeFiles("Nested"));
    const entry = await nestedStore.get("key");
    expect(entry).not.toBeNull();
    expect(entry?.files[0]!.path).toBe("components/Nested.tsx");
  });

  test("clear() removes all entries", async () => {
    await store.set("a", makeFiles("A"));
    await store.set("b", makeFiles("B"));

    await store.clear();

    expect(await store.has("a")).toBe(false);
    expect(await store.has("b")).toBe(false);
  });

  test("clear() keeps directory intact", async () => {
    await store.set("a", makeFiles("A"));
    await store.clear();

    // directory still exists — can write again
    await store.set("new", makeFiles("New"));
    expect(await store.has("new")).toBe(true);
  });

  test("multiple entries coexist", async () => {
    await store.set("x", makeFiles("X"));
    await store.set("y", makeFiles("Y"));
    await store.set("z", makeFiles("Z"));

    const x = await store.get("x");
    const y = await store.get("y");
    const z = await store.get("z");

    expect(x?.files[0]!.path).toBe("components/X.tsx");
    expect(y?.files[0]!.path).toBe("components/Y.tsx");
    expect(z?.files[0]!.path).toBe("components/Z.tsx");
  });

  test("files array preserved exactly", async () => {
    const files: FileOutput[] = [
      { path: "a.tsx", content: "content-a", hash: "ha" },
      { path: "b.css", content: "content-b", hash: "hb" },
      { path: "c.test.tsx", content: "content-c", hash: "hc" },
    ];

    await store.set("multi", files);
    const entry = await store.get("multi");

    expect(entry?.files).toHaveLength(3);
    expect(entry?.files).toEqual(files);
  });
});

describe("computeCacheKey", () => {
  test("same inputs produce same key", () => {
    const inputs = makeInputs();
    const a = computeCacheKey(inputs);
    const b = computeCacheKey(inputs);
    expect(a).toBe(b);
  });

  test("different inputs produce different key", () => {
    const a = computeCacheKey(makeInputs({ specHash: "aaa" }));
    const b = computeCacheKey(makeInputs({ specHash: "bbb" }));
    expect(a).not.toBe(b);
  });

  test("depHashes order doesn't matter — sorted internally", () => {
    const a = computeCacheKey(makeInputs({ depHashes: ["z", "a", "m"] }));
    const b = computeCacheKey(makeInputs({ depHashes: ["a", "m", "z"] }));
    expect(a).toBe(b);
  });

  test("empty depHashes produces valid key", () => {
    const key = computeCacheKey(makeInputs({ depHashes: [] }));
    expect(key).toHaveLength(64);
    expect(key).toMatch(/^[0-9a-f]{64}$/);
  });

  test("returns 64-char hex string", () => {
    const key = computeCacheKey(makeInputs());
    expect(key).toHaveLength(64);
    expect(key).toMatch(/^[0-9a-f]{64}$/);
  });
});
