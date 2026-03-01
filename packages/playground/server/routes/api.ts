/**
 * API route dispatch — maps URL patterns to handlers.
 */

import type { ServerContext } from "../context";

export async function handleApiRequest(
  req: Request,
  ctx: ServerContext,
): Promise<Response> {
  const url = new URL(req.url);
  const path = url.pathname;
  const method = req.method;

  // GET /api/config
  if (method === "GET" && path === "/api/config") {
    const { handleGetConfig } = await import("../handlers/config");
    return handleGetConfig(ctx);
  }

  // GET /api/components or /api/components/:name
  if (method === "GET" && path.startsWith("/api/components")) {
    const { handleGetComponents, handleGetComponent } =
      await import("../handlers/components");
    const name = path.replace("/api/components", "").replace(/^\//, "");
    return name ? handleGetComponent(ctx, name) : handleGetComponents(ctx);
  }

  // GET /api/tokens
  if (method === "GET" && path === "/api/tokens") {
    const { handleGetTokens } = await import("../handlers/tokens");
    return handleGetTokens(ctx);
  }

  // GET /api/status
  if (method === "GET" && path === "/api/status") {
    const { handleGetStatus } = await import("../handlers/status");
    return handleGetStatus(ctx);
  }

  // GET /api/validate
  if (method === "GET" && path === "/api/validate") {
    const { handleGetValidate } = await import("../handlers/validate");
    return handleGetValidate(ctx);
  }

  // GET /api/sse
  if (method === "GET" && path === "/api/sse") {
    const { handleSSE } = await import("../routes/sse");
    return handleSSE(ctx);
  }

  // POST /api/compile or /api/compile/:name
  if (method === "POST" && path.startsWith("/api/compile")) {
    const { handleCompile } = await import("../handlers/compile");
    const name = path.replace("/api/compile", "").replace(/^\//, "");
    return handleCompile(ctx, name || undefined);
  }

  // POST /api/lock/:name
  if (method === "POST" && path.startsWith("/api/lock/")) {
    const { handleLock } = await import("../handlers/lock");
    const name = path.replace("/api/lock/", "");
    return handleLock(ctx, name);
  }

  // POST /api/unlock/:name
  if (method === "POST" && path.startsWith("/api/unlock/")) {
    const { handleUnlock } = await import("../handlers/lock");
    const name = path.replace("/api/unlock/", "");
    return handleUnlock(ctx, name);
  }

  // POST /api/rollback/:name
  if (method === "POST" && path.startsWith("/api/rollback/")) {
    const { handleRollback } = await import("../handlers/rollback");
    const name = path.replace("/api/rollback/", "");
    return handleRollback(ctx, name);
  }

  return Response.json({ error: "Not found" }, { status: 404 });
}
