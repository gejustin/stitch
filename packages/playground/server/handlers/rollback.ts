import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { CacheStore } from "@gejustin/stitch/cache";
import { StateManager } from "@gejustin/stitch/state";
import type { ServerContext } from "../context";
import { broadcast } from "../routes/sse";

export async function handleRollback(
  ctx: ServerContext,
  name: string,
): Promise<Response> {
  try {
    const stateDir = join(ctx.config.rootDir, ".stitch");
    const cacheDir = join(stateDir, "cache");
    const stateManager = new StateManager(stateDir);
    const cacheStore = new CacheStore(cacheDir);
    const targetName = "react";
    const targetConfig = ctx.config.targets[targetName];

    if (!targetConfig) {
      return Response.json(
        { error: `Unknown target: ${targetName}` },
        { status: 400 },
      );
    }

    let restoredCacheKey: string | null = null;

    await stateManager.withLock(async (state) => {
      const comp = state.components[name];
      if (!comp) throw new Error(`Component '${name}' not found`);
      const ts = comp.targets[targetName];
      if (!ts || ts.history.length === 0)
        throw new Error(`No history for ${name} (${targetName})`);
      restoredCacheKey = stateManager.rollback(ts);
    });

    if (!restoredCacheKey) {
      return Response.json(
        { error: `No rollback entry for ${name}` },
        { status: 404 },
      );
    }

    const cached = await cacheStore.get(restoredCacheKey);
    if (!cached) {
      return Response.json(
        { error: `Cache entry ${restoredCacheKey} not found` },
        { status: 404 },
      );
    }

    // Write restored files
    const outputDir = targetConfig.output;
    for (const file of cached.files) {
      const filePath = join(outputDir, file.path);
      const dir = dirname(filePath);
      if (!existsSync(dir)) await mkdir(dir, { recursive: true });
      await writeFile(filePath, file.content, "utf-8");
    }

    broadcast(ctx, { type: "status:changed" });
    return Response.json({
      ok: true,
      component: name,
      files: cached.files.length,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const status = message.includes("not found") ? 404 : 500;
    return Response.json({ error: message }, { status });
  }
}
