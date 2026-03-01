import type { ServerContext } from "../context";

export async function handleGetValidate(ctx: ServerContext): Promise<Response> {
  try {
    const summary = await ctx.engine.validate();
    return Response.json(summary);
  } catch (err) {
    return Response.json(
      { error: err instanceof Error ? err.message : String(err) },
      { status: 500 },
    );
  }
}
