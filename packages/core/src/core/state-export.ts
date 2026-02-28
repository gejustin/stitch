/**
 * state-export.ts — Export/import build state + artifacts.
 *
 * Export bundles are self-contained JSON files with state metadata
 * plus file contents. Portable across machines — no git required.
 */

import { readFile, writeFile } from "node:fs/promises";
import type {
  ArtifactKind,
  BuildState,
  ExportArtifact,
  ExportBundle,
  FileOutput,
} from "../types.js";
import { exportCorrupted } from "./errors.js";
import type { CacheStore } from "./cache.js";
import type { StateManager } from "./state.js";

export interface ExportOptions {
  /** Export specific component only */
  component?: string;
  /** Output file path */
  output?: string;
}

export interface ImportOptions {
  /** Import specific component only */
  component?: string;
  /** Overwrite locked components */
  force?: boolean;
}

/** Classifies a file path into an ArtifactKind */
function classifyPath(path: string): ArtifactKind | null {
  if (path.endsWith(".stories.tsx")) return "stories";
  if (path.endsWith(".tsx")) return "component";
  return null;
}

export class StateExporter {
  constructor(
    private readonly stateManager: StateManager,
    private readonly cacheStore: CacheStore,
    private readonly projectName: string,
  ) {}

  async exportBundle(options: ExportOptions = {}): Promise<ExportBundle> {
    const state = await this.stateManager.load();

    // Filter components if specified
    const filteredState: BuildState = options.component
      ? {
          ...state,
          components: state.components[options.component]
            ? { [options.component]: state.components[options.component]! }
            : {},
        }
      : state;

    // Collect artifacts from cache
    const artifacts: Record<string, Record<string, ExportArtifact[]>> = {};

    for (const [compName, comp] of Object.entries(filteredState.components)) {
      artifacts[compName] = {};

      for (const [targetName, ts] of Object.entries(comp.targets)) {
        const cached = await this.cacheStore.get(ts.cacheKey);
        if (!cached) continue;

        artifacts[compName]![targetName] = cached.files
          .map((f): ExportArtifact | null => {
            const kind = classifyPath(f.path);
            if (!kind) return null;
            return {
              kind,
              path: f.path,
              content: f.content,
              hash: f.hash,
            };
          })
          .filter((a): a is ExportArtifact => a !== null);
      }
    }

    const bundle: ExportBundle = {
      version: 1,
      exportedAt: new Date().toISOString(),
      project: this.projectName,
      state: filteredState,
      artifacts,
    };

    if (options.output) {
      await writeFile(options.output, JSON.stringify(bundle, null, 2), "utf-8");
    }

    return bundle;
  }

  async importBundle(
    bundlePath: string,
    options: ImportOptions = {},
  ): Promise<{ imported: string[]; skipped: string[] }> {
    const raw = await readFile(bundlePath, "utf-8");
    let bundle: ExportBundle;

    try {
      bundle = JSON.parse(raw) as ExportBundle;
    } catch {
      throw exportCorrupted(bundlePath, "invalid JSON");
    }

    if (bundle.version !== 1) {
      throw exportCorrupted(
        bundlePath,
        `unsupported export version: ${bundle.version}`,
      );
    }

    const imported: string[] = [];
    const skipped: string[] = [];

    await this.stateManager.withLock(async (state) => {
      for (const [compName, compState] of Object.entries(
        bundle.state.components,
      )) {
        // Filter by component if specified
        if (options.component && compName !== options.component) continue;

        // Check if component is locked in current state
        const existing = state.components[compName];
        if (existing && !options.force) {
          const anyLocked = Object.values(existing.targets).some((ts) =>
            Object.values(ts.artifacts).some((a) => a.locked),
          );
          if (anyLocked) {
            skipped.push(compName);
            continue;
          }
        }

        // Import state
        state.components[compName] = compState;

        // Import artifacts to cache
        const compArtifacts = bundle.artifacts[compName];
        if (compArtifacts) {
          for (const [targetName, arts] of Object.entries(compArtifacts)) {
            const ts = compState.targets[targetName];
            if (!ts) continue;

            // Reconstruct FileOutput array from exported artifacts
            const files: FileOutput[] = arts.map((a) => ({
              path: a.path,
              content: a.content,
              hash: a.hash,
            }));

            if (files.length > 0) {
              await this.cacheStore.set(ts.cacheKey, files);
            }
          }
        }

        imported.push(compName);
      }
    });

    return { imported, skipped };
  }
}
