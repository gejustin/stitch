import { join } from "node:path";
import { StateManager } from "@gejustin/stitch/state";
import type { ServerContext } from "../context";
import { broadcast } from "../routes/sse";

async function toggleLock(
  ctx: ServerContext,
  name: string,
  lock: boolean,
): Promise<Response> {
  try {
    const stateDir = join(ctx.config.rootDir, ".stitch");
    const stateManager = new StateManager(stateDir);

    await stateManager.withLock(async (state) => {
      const comp = state.components[name];
      if (!comp) {
        throw new Error(
          `Component '${name}' must be compiled before it can be ${lock ? "locked" : "unlocked"}`,
        );
      }

      for (const ts of Object.values(comp.targets)) {
        if (ts.artifacts) {
          for (const artifact of Object.values(ts.artifacts)) {
            artifact.locked = lock;
          }
        }
      }
    });

    broadcast(ctx, { type: "status:changed" });
    return Response.json({ ok: true, component: name, locked: lock });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const status = message.includes("must be compiled") ? 400 : 500;
    return Response.json({ error: message }, { status });
  }
}

export function handleLock(
  ctx: ServerContext,
  name: string,
): Promise<Response> {
  return toggleLock(ctx, name, true);
}

export function handleUnlock(
  ctx: ServerContext,
  name: string,
): Promise<Response> {
  return toggleLock(ctx, name, false);
}
