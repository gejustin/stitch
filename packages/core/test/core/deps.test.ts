import { describe, expect, test } from "bun:test";
import { resolve } from "node:path";
import {
  buildDependencyGraph,
  getComponentDependencies,
} from "../../src/core/deps";
import { StitchDiagnostic } from "../../src/core/errors";
import { parseComponentSpecs } from "../../src/core/parser";
import type { ParsedComponent } from "../../src/types";

const COMPONENTS_DIR = resolve(import.meta.dir, "../fixtures/specs/components");

// ─── Test Helpers ──────────────────────────────────────────────

/** Minimal ParsedComponent stub. Only fields deps module cares about. */
function stub(name: string, uses?: string[]): ParsedComponent {
  return {
    name,
    description: `${name} stub`,
    tokens: { uses: [] },
    specHash: "deadbeef",
    sourcePath: `specs/${name.toLowerCase()}.yaml`,
    ...(uses ? { composition: { structure: "", components: { uses } } } : {}),
  };
}

// ─── buildDependencyGraph ──────────────────────────────────────

describe("buildDependencyGraph", () => {
  test("fixture components — Button and Card are level 0, Combobox depends on Input+Tag", async () => {
    const components = await parseComponentSpecs(COMPONENTS_DIR);
    const graph = buildDependencyGraph(components);

    // Button and Card have no composition.components.uses → level 0
    const level0Names = graph.levels[0]!.map((c) => c.name).sort();
    expect(level0Names).toContain("Button");
    expect(level0Names).toContain("Card");

    // Combobox uses Input and Tag (not in fixtures) → still leveled based on known deps
    // Since Input/Tag don't exist, Combobox's known deps are empty → level 0 as well
    // (unknown deps are warnings, not blocking)
    expect(level0Names).toContain("Combobox");
    expect(graph.levels).toHaveLength(1);
  });

  test("1. all leaf components → single level 0", () => {
    const components = [stub("A"), stub("B"), stub("C")];
    const graph = buildDependencyGraph(components);

    expect(graph.levels).toHaveLength(1);
    expect(graph.levels[0]!.map((c) => c.name).sort()).toEqual(["A", "B", "C"]);
    expect(graph.order).toHaveLength(3);
  });

  test("2. linear chain: A→B→C → 3 levels", () => {
    const c = stub("C");
    const b = stub("B", ["C"]);
    const a = stub("A", ["B"]);
    const graph = buildDependencyGraph([a, b, c]);

    expect(graph.levels).toHaveLength(3);
    expect(graph.levels[0]!.map((c) => c.name)).toEqual(["C"]);
    expect(graph.levels[1]!.map((c) => c.name)).toEqual(["B"]);
    expect(graph.levels[2]!.map((c) => c.name)).toEqual(["A"]);

    // topological order: C before B before A
    const orderIdxC = graph.order.indexOf("C");
    const orderIdxB = graph.order.indexOf("B");
    const orderIdxA = graph.order.indexOf("A");
    expect(orderIdxC).toBeLessThan(orderIdxB);
    expect(orderIdxB).toBeLessThan(orderIdxA);
  });

  test("3. diamond: D→B,C; B→A; C→A → 3 levels", () => {
    const a = stub("A");
    const b = stub("B", ["A"]);
    const c = stub("C", ["A"]);
    const d = stub("D", ["B", "C"]);
    const graph = buildDependencyGraph([d, c, b, a]);

    expect(graph.levels).toHaveLength(3);
    expect(graph.levels[0]!.map((c) => c.name)).toEqual(["A"]);
    expect(graph.levels[1]!.map((c) => c.name).sort()).toEqual(["B", "C"]);
    expect(graph.levels[2]!.map((c) => c.name)).toEqual(["D"]);

    // A before B and C; B and C before D
    const orderIdxA = graph.order.indexOf("A");
    const orderIdxB = graph.order.indexOf("B");
    const orderIdxC = graph.order.indexOf("C");
    const orderIdxD = graph.order.indexOf("D");
    expect(orderIdxA).toBeLessThan(orderIdxB);
    expect(orderIdxA).toBeLessThan(orderIdxC);
    expect(orderIdxB).toBeLessThan(orderIdxD);
    expect(orderIdxC).toBeLessThan(orderIdxD);
  });

  test("4. circular: A→B→C→A → throws S003 with cycle path", () => {
    const a = stub("A", ["B"]);
    const b = stub("B", ["C"]);
    const c = stub("C", ["A"]);

    expect(() => buildDependencyGraph([a, b, c])).toThrow(StitchDiagnostic);
    try {
      buildDependencyGraph([a, b, c]);
    } catch (e) {
      const err = e as StitchDiagnostic;
      expect(err.code).toBe("S003");
      expect(err.severity).toBe("fatal");
      expect(err.message).toContain("->");
    }
  });

  test("5. self-reference: A→A → throws S003", () => {
    const a = stub("A", ["A"]);

    expect(() => buildDependencyGraph([a])).toThrow(StitchDiagnostic);
    try {
      buildDependencyGraph([a]);
    } catch (e) {
      const err = e as StitchDiagnostic;
      expect(err.code).toBe("S003");
      expect(err.message).toContain("A");
    }
  });

  test("6. empty input → empty levels and order", () => {
    const graph = buildDependencyGraph([]);

    expect(graph.levels).toEqual([]);
    expect(graph.order).toEqual([]);
  });

  test("7. mix of leaves and dependents → correct level assignment", () => {
    const leaf1 = stub("Leaf1");
    const leaf2 = stub("Leaf2");
    const mid = stub("Mid", ["Leaf1"]);
    const top = stub("Top", ["Mid", "Leaf2"]);
    const graph = buildDependencyGraph([top, mid, leaf1, leaf2]);

    expect(graph.levels).toHaveLength(3);
    expect(graph.levels[0]!.map((c) => c.name).sort()).toEqual([
      "Leaf1",
      "Leaf2",
    ]);
    expect(graph.levels[1]!.map((c) => c.name)).toEqual(["Mid"]);
    expect(graph.levels[2]!.map((c) => c.name)).toEqual(["Top"]);
  });

  test("8. multiple independent chains → each chain leveled correctly", () => {
    // Chain 1: X→Y
    const y = stub("Y");
    const x = stub("X", ["Y"]);
    // Chain 2: P→Q→R
    const r = stub("R");
    const q = stub("Q", ["R"]);
    const p = stub("P", ["Q"]);
    // Standalone
    const s = stub("S");

    const graph = buildDependencyGraph([x, y, p, q, r, s]);

    expect(graph.levels).toHaveLength(3);
    const l0 = graph.levels[0]!.map((c) => c.name).sort();
    const l1 = graph.levels[1]!.map((c) => c.name).sort();
    const l2 = graph.levels[2]!.map((c) => c.name).sort();

    expect(l0).toEqual(["R", "S", "Y"]);
    expect(l1).toEqual(["Q", "X"]);
    expect(l2).toEqual(["P"]);
  });

  test("unknown deps treated as warnings, component still leveled", () => {
    // A depends on "Unknown" which doesn't exist in the set
    const a = stub("A", ["Unknown"]);
    const b = stub("B");

    // Should not throw
    const graph = buildDependencyGraph([a, b]);

    // A's known deps are empty (Unknown is ignored) → level 0
    expect(graph.levels).toHaveLength(1);
    expect(graph.levels[0]!.map((c) => c.name).sort()).toEqual(["A", "B"]);
  });
});

// ─── getComponentDependencies ──────────────────────────────────

describe("getComponentDependencies", () => {
  test("9. leaf component → empty array", () => {
    const leaf = stub("Button");
    const all = [leaf, stub("Card")];

    expect(getComponentDependencies(leaf, all)).toEqual([]);
  });

  test("10. component with uses → returns matching components", () => {
    const a = stub("A");
    const b = stub("B");
    const c = stub("C", ["A", "B"]);
    const all = [a, b, c];

    const deps = getComponentDependencies(c, all);
    expect(deps.map((d) => d.name).sort()).toEqual(["A", "B"]);
  });

  test("11. component with unknown uses → returns only known matches", () => {
    const a = stub("A");
    const c = stub("C", ["A", "Missing"]);
    const all = [a, c];

    const deps = getComponentDependencies(c, all);
    expect(deps).toHaveLength(1);
    expect(deps[0]!.name).toBe("A");
  });

  test("component without composition → empty array", () => {
    const a: ParsedComponent = {
      name: "A",
      description: "no comp",
      tokens: { uses: [] },
      specHash: "abc",
      sourcePath: "a.yaml",
    };

    expect(getComponentDependencies(a, [a])).toEqual([]);
  });
});
