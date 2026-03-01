import type { ServerContext } from "../context";

export function handleGetConfig(ctx: ServerContext): Response {
  const { config } = ctx;
  // Sanitize: strip AI credentials, expose hasAIKey flag
  const hasAIKey = !!(
    config.ai?.project ||
    process.env["ANTHROPIC_API_KEY"] ||
    process.env["ANTHROPIC_VERTEX_PROJECT_ID"]
  );

  return Response.json({
    name: config.name,
    version: config.version,
    description: config.description,
    targets: Object.keys(config.targets),
    hasAIKey,
  });
}
