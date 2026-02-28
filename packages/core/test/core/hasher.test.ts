import { describe, expect, test } from "bun:test";
import { join } from "node:path";
import { hash, hashFile, hashObject } from "../../src/core/hasher";

const FIXTURE_PATH = join(import.meta.dir, "../fixtures/hash-fixture.txt");

describe("hasher", () => {
  describe("hash", () => {
    test("same inputs produce same output", () => {
      const a = hash("hello", "world");
      const b = hash("hello", "world");
      expect(a).toBe(b);
    });

    test("different inputs produce different output", () => {
      const a = hash("hello");
      const b = hash("world");
      expect(a).not.toBe(b);
    });

    test("delimited inputs differ from plain concatenation", () => {
      const combined = hash("helloworld");
      const separate = hash("hello", "world");
      expect(combined).not.toBe(separate);
    });

    test("boundary ambiguity resolved by delimiter", () => {
      const a = hash("ab", "c");
      const b = hash("a", "bc");
      expect(a).not.toBe(b);
    });

    test("empty input produces valid 64-char hex", () => {
      const result = hash();
      expect(result).toHaveLength(64);
      expect(result).toMatch(/^[0-9a-f]{64}$/);
    });

    test("returns 64-char lowercase hex string", () => {
      const result = hash("test");
      expect(result).toHaveLength(64);
      expect(result).toMatch(/^[0-9a-f]{64}$/);
    });
  });

  describe("hashObject", () => {
    test("key-order independent", () => {
      const a = hashObject({ a: 1, b: 2 });
      const b = hashObject({ b: 2, a: 1 });
      expect(a).toBe(b);
    });

    test("nested object determinism", () => {
      const a = hashObject({ x: { c: 3, a: 1 }, y: { b: 2, d: 4 } });
      const b = hashObject({ y: { d: 4, b: 2 }, x: { a: 1, c: 3 } });
      expect(a).toBe(b);
    });

    test("different values produce different hashes", () => {
      const a = hashObject({ a: 1 });
      const b = hashObject({ a: 2 });
      expect(a).not.toBe(b);
    });

    test("handles arrays (order-sensitive)", () => {
      const a = hashObject({ items: [1, 2, 3] });
      const b = hashObject({ items: [3, 2, 1] });
      expect(a).not.toBe(b);
    });

    test("handles null and primitive values", () => {
      const a = hashObject(null);
      const b = hashObject(42);
      const c = hashObject("str");
      expect(a).toHaveLength(64);
      expect(b).toHaveLength(64);
      expect(c).toHaveLength(64);
      expect(a).not.toBe(b);
    });
  });

  describe("hashFile", () => {
    test("hashes file content to 64-char hex", async () => {
      const result = await hashFile(FIXTURE_PATH);
      expect(result).toHaveLength(64);
      expect(result).toMatch(/^[0-9a-f]{64}$/);
    });

    test("same file produces same hash", async () => {
      const a = await hashFile(FIXTURE_PATH);
      const b = await hashFile(FIXTURE_PATH);
      expect(a).toBe(b);
    });

    test("file hash matches manual content hash", async () => {
      const file = Bun.file(FIXTURE_PATH);
      const content = await file.text();
      const fileHash = await hashFile(FIXTURE_PATH);
      const manualHash = hash(content);
      expect(fileHash).toBe(manualHash);
    });
  });
});
