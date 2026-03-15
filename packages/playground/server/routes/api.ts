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

  if (method === "GET" && path.startsWith("/api/components")) {
    const segments = path
      .replace("/api/components", "")
      .replace(/^\//, "")
      .split("/");
    const name = segments[0];
    const sub = segments[1];

    if (name && sub === "spec") {
      const { handleGetComponentSpec } = await import("../handlers/components");
      return handleGetComponentSpec(ctx, name);
    }
    if (name && sub === "preview") {
      const { handleGetComponentPreview } =
        await import("../handlers/components");
      return handleGetComponentPreview(ctx, name);
    }
    if (name && !sub) {
      const { handleGetComponent } = await import("../handlers/components");
      return handleGetComponent(ctx, name);
    }
    const { handleGetComponents } = await import("../handlers/components");
    return handleGetComponents(ctx);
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

  if (method === "POST" && path.startsWith("/api/components/")) {
    const segments = path.replace("/api/components/", "").split("/");
    const name = segments[0];
    const sub = segments[1];

    if (name && sub === "spec") {
      const { handleSaveComponentSpec } =
        await import("../handlers/components");
      return handleSaveComponentSpec(ctx, name, req);
    }
  }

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
