import type { ServerContext, SSEClient } from "../context";

let clientId = 0;

export function handleSSE(ctx: ServerContext): Response {
  const id = String(++clientId);

  const stream = new ReadableStream({
    start(controller) {
      const client: SSEClient = { id, controller };
      ctx.sseClients.add(client);

      // Send initial connected event
      controller.enqueue(
        `data: ${JSON.stringify({ type: "connected", id })}\n\n`,
      );

      // Heartbeat every 30s to keep connection alive
      const heartbeat = setInterval(() => {
        try {
          controller.enqueue(`: heartbeat\n\n`);
        } catch {
          clearInterval(heartbeat);
          ctx.sseClients.delete(client);
        }
      }, 30_000);

      // Cleanup on close — ReadableStream cancel
    },
    cancel() {
      for (const client of ctx.sseClients) {
        if (client.id === id) {
          ctx.sseClients.delete(client);
          break;
        }
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
      "Access-Control-Allow-Origin": "*",
    },
  });
}

export function broadcast(ctx: ServerContext, data: unknown): void {
  const payload = `data: ${JSON.stringify(data)}\n\n`;
  for (const client of ctx.sseClients) {
    try {
      client.controller.enqueue(payload);
    } catch {
      ctx.sseClients.delete(client);
    }
  }
}
