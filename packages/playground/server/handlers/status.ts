import type { ServerContext } from "../context";

export async function handleGetStatus(ctx: ServerContext): Promise<Response> {
  try {
    const status = await ctx.engine.status();
    return Response.json(status);
  } catch (err) {
    return Response.json(
      { error: err instanceof Error ? err.message : String(err) },
      { status: 500 },
    );
  }
}
