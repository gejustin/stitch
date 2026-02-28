/**
 * deps.ts — Dependency graph for component compilation ordering.
 *
 * Builds a leveled DAG from composition.components.uses references.
 * Level 0 = leaves (no deps). Higher levels depend on lower ones.
 * Components within the same level can compile in parallel.
 */

import type { ParsedComponent } from "../types.js";
import { circularRef } from "./errors.js";

// ─── Public Types ──────────────────────────────────────────────

export interface DependencyGraph {
	/** Components grouped by dependency level. Level 0 = no deps. */
	levels: ParsedComponent[][];
	/** Topological order (component names). Deps before dependents. */
	order: string[];
}

// ─── Public API ────────────────────────────────────────────────

/**
 * Build a dependency graph from parsed components.
 *
 * 1. Build adjacency list from composition.components.uses
 * 2. Detect cycles via DFS → throw circularRef (S003)
 * 3. Topological sort (Kahn's algorithm)
 * 4. Group into levels by max-depth from leaves
 */
export function buildDependencyGraph(components: ParsedComponent[]): DependencyGraph {
	if (components.length === 0) {
		return { levels: [], order: [] };
	}

	const byName = new Map<string, ParsedComponent>();
	for (const c of components) {
		byName.set(c.name, c);
	}

	// Adjacency: component name → names it depends on (only known ones)
	const adj = new Map<string, string[]>();
	// Reverse adjacency for Kahn's: component name → names that depend on it
	const inDegree = new Map<string, number>();

	for (const c of components) {
		const uses = getUses(c);
		const knownDeps = uses.filter((name) => byName.has(name));
		adj.set(c.name, knownDeps);
		if (!inDegree.has(c.name)) {
			inDegree.set(c.name, 0);
		}
	}

	// Compute in-degrees
	for (const [_name, deps] of adj) {
		for (const dep of deps) {
			inDegree.set(dep, (inDegree.get(dep) ?? 0) + 1);
		}
	}

	// Detect cycles via DFS before sorting
	detectCycles(components, adj, byName);

	// Kahn's algorithm for topological sort
	const order: string[] = [];
	const queue: string[] = [];

	for (const [name, degree] of inDegree) {
		if (degree === 0) {
			queue.push(name);
		}
	}
	// Sort queue for deterministic output
	queue.sort();

	const remaining = new Map(inDegree);

	while (queue.length > 0) {
		const name = queue.shift();
		if (name === undefined) break;
		order.push(name);

		// Find all components that depend on this one
		for (const [candidate, deps] of adj) {
			if (deps.includes(name)) {
				const newDeg = (remaining.get(candidate) ?? 1) - 1;
				remaining.set(candidate, newDeg);
				if (newDeg === 0) {
					queue.push(candidate);
					queue.sort();
				}
			}
		}
	}

	// Compute levels: level = 1 + max level of deps (leaves = 0)
	const levelOf = new Map<string, number>();

	function computeLevel(name: string): number {
		const cached = levelOf.get(name);
		if (cached !== undefined) return cached;
		const deps = adj.get(name) ?? [];
		if (deps.length === 0) {
			levelOf.set(name, 0);
			return 0;
		}
		const maxDepLevel = Math.max(...deps.map(computeLevel));
		const level = maxDepLevel + 1;
		levelOf.set(name, level);
		return level;
	}

	for (const c of components) {
		computeLevel(c.name);
	}

	// Group into levels
	const maxLevel = Math.max(...Array.from(levelOf.values()));
	const levels: ParsedComponent[][] = [];
	for (let i = 0; i <= maxLevel; i++) {
		const atLevel = components
			.filter((c) => levelOf.get(c.name) === i)
			.sort((a, b) => a.name.localeCompare(b.name));
		levels.push(atLevel);
	}

	// Topological order: leaves first (reverse the dep direction)
	// Kahn's gave us dependents-last, which is what we want:
	// components with no incoming edges (leaves) come first.
	// Actually Kahn's on reversed edges: we want deps before dependents.
	// Re-derive from levels: level 0 first, then level 1, etc.
	const sortedOrder: string[] = [];
	for (const level of levels) {
		for (const c of level) {
			sortedOrder.push(c.name);
		}
	}

	return { levels, order: sortedOrder };
}

/**
 * Return direct dependencies of a component (resolved from uses).
 * Only returns components present in allComponents. Unknown refs silently skipped.
 */
export function getComponentDependencies(
	component: ParsedComponent,
	allComponents: ParsedComponent[],
): ParsedComponent[] {
	const uses = getUses(component);
	if (uses.length === 0) return [];

	const byName = new Map<string, ParsedComponent>();
	for (const c of allComponents) {
		byName.set(c.name, c);
	}

	const deps: ParsedComponent[] = [];
	for (const name of uses) {
		const resolved = byName.get(name);
		if (resolved) {
			deps.push(resolved);
		}
	}
	return deps;
}

// ─── Internals ─────────────────────────────────────────────────

/** Extract composition.components.uses or empty array. */
function getUses(component: ParsedComponent): string[] {
	return component.composition?.components.uses ?? [];
}

/**
 * DFS cycle detection. Throws circularRef on first cycle found.
 * Uses standard white/gray/black coloring.
 */
function detectCycles(
	components: ParsedComponent[],
	adj: Map<string, string[]>,
	byName: Map<string, ParsedComponent>,
): void {
	const WHITE = 0; // unvisited
	const GRAY = 1; // in current path
	const BLACK = 2; // fully processed

	const color = new Map<string, number>();
	const parent = new Map<string, string | null>();

	for (const c of components) {
		color.set(c.name, WHITE);
	}

	function dfs(name: string): void {
		color.set(name, GRAY);

		for (const dep of adj.get(name) ?? []) {
			if (color.get(dep) === GRAY) {
				// Found cycle — reconstruct path
				const cycle = reconstructCycle(name, dep, parent);
				const comp = byName.get(name);
				throw circularRef(comp?.sourcePath ?? "unknown", cycle);
			}
			if (color.get(dep) === WHITE) {
				parent.set(dep, name);
				dfs(dep);
			}
		}

		color.set(name, BLACK);
	}

	for (const c of components) {
		if (color.get(c.name) === WHITE) {
			parent.set(c.name, null);
			dfs(c.name);
		}
	}
}

/**
 * Reconstruct the cycle path from parent map.
 * from = node where cycle was detected (gray node visiting gray dep)
 * to = the back-edge target (already gray)
 */
function reconstructCycle(from: string, to: string, parent: Map<string, string | null>): string[] {
	if (from === to) {
		// Self-reference
		return [from, from];
	}

	// Walk from `from` back to `to` via parent pointers
	const path: string[] = [from];
	let current: string | null | undefined = parent.get(from);
	while (current != null && current !== to) {
		path.push(current);
		current = parent.get(current);
	}
	path.push(to);
	path.reverse();
	path.push(to); // close the cycle
	return path;
}
