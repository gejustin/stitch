import type { ServerContext } from "../context";

export async function handleGetTokens(ctx: ServerContext): Promise<Response> {
  try {
    const { parseTokenFiles } = await import("@gejustin/stitch/parser");
    const { resolveTokens } = await import("@gejustin/stitch/tokens");
    const tokenFiles = await parseTokenFiles(ctx.config.tokens);
    const resolved = resolveTokens(tokenFiles);

    // Group resolved tokens by category
    const grouped: Record<string, Record<string, string | number>> = {};
    for (const [path, value] of Object.entries(resolved.flat)) {
      const category = path.split(".")[0];
      if (!grouped[category]) grouped[category] = {};
      grouped[category][path] = value;
    }

    return Response.json({
      grouped,
      flat: resolved.flat,
      hash: resolved.hash,
    });
  } catch (err) {
    return Response.json(
      { error: err instanceof Error ? err.message : String(err) },
      { status: 500 },
    );
  }
}
