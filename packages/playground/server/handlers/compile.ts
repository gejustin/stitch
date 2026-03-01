import type { ServerContext } from "../context";
import { broadcast } from "../routes/sse";

export async function handleCompile(
  ctx: ServerContext,
  component?: string,
): Promise<Response> {
  // Check if already compiling
  if (ctx.compiling) {
    return Response.json(
      { error: "Compile already in progress" },
      { status: 409 },
    );
  }

  // Check AI key
  const hasKey = !!(
    ctx.config.ai?.project ||
    process.env["ANTHROPIC_API_KEY"] ||
    process.env["ANTHROPIC_VERTEX_PROJECT_ID"]
  );
  if (!hasKey) {
    return Response.json(
      {
        error:
          "No AI key configured. Set ANTHROPIC_API_KEY or configure vertex in stitch.config.yaml",
      },
      { status: 403 },
    );
  }

  ctx.compiling = true;

  // Fire async — return 202 immediately
  const target = "react";
  const request = {
    target,
    component,
    force: true,
  };

  if (!ctx.listenersRegistered) {
    ctx.engine.on("build:start", (e) => broadcast(ctx, e));
    ctx.engine.on("component:start", (e) => broadcast(ctx, e));
    ctx.engine.on("component:done", (e) => broadcast(ctx, e));
    ctx.engine.on("build:done", (e) => broadcast(ctx, e));
    ctx.listenersRegistered = true;
  }

  ctx.engine
    .compile(request)
    .then(() => {
      broadcast(ctx, { type: "status:changed" });
    })
    .catch((err) => {
      broadcast(ctx, {
        type: "compile:error",
        error: err instanceof Error ? err.message : String(err),
      });
    })
    .finally(() => {
      ctx.compiling = false;
    });

  return Response.json(
    { status: "accepted", component: component ?? "all", target },
    { status: 202 },
  );
}
