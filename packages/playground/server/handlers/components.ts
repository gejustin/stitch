import { readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { join } from "node:path";
import type { ServerContext } from "../context";

type DisplayStatus = "locked" | "stale" | "fresh" | "new";

function deriveDisplayStatus(comp: {
  targets: Array<{
    artifacts: Record<string, { locked: boolean }>;
    cached: boolean;
    compiledAt?: string;
    specChanged: boolean;
  }>;
}): DisplayStatus {
  const t = comp.targets[0];
  if (!t) return "new";
  const allLocked = Object.values(t.artifacts).every((a) => a.locked);
  if (allLocked) return "locked";
  if (t.specChanged) return "stale";
  if (t.compiledAt) return "fresh";
  return "new";
}

export async function handleGetComponents(
  ctx: ServerContext,
): Promise<Response> {
  try {
    const status = await ctx.engine.status();
    const components = status.components.map((c) => ({
      name: c.name,
      displayStatus: deriveDisplayStatus(c),
      targets: c.targets,
    }));
    return Response.json({ components });
  } catch (err) {
    return Response.json(
      { error: err instanceof Error ? err.message : String(err) },
      { status: 500 },
    );
  }
}

export async function handleGetComponent(
  ctx: ServerContext,
  name: string,
): Promise<Response> {
  try {
    // Get spec data via engine parse
    const { parseSpecs } = await import("@gejustin/stitch/parser");
    const { resolveTokens } = await import("@gejustin/stitch/tokens");
    const { tokens, components } = await parseSpecs(ctx.config);
    const spec = components.find((c) => c.name === name);

    if (!spec) {
      return Response.json(
        { error: `Component '${name}' not found` },
        { status: 404 },
      );
    }

    // Resolve tokens and filter to what this component uses
    const resolved = resolveTokens(tokens);
    const usedTokens: Record<string, string | number> = {};
    for (const ref of spec.tokens.uses) {
      const val = resolved.flat[ref];
      if (val !== undefined) usedTokens[ref] = val;
    }

    // Get status for this component
    const status = await ctx.engine.status();
    const statusEntry = status.components.find((c) => c.name === name);

    return Response.json({
      spec,
      tokens: usedTokens,
      status: statusEntry
        ? {
            displayStatus: deriveDisplayStatus(statusEntry),
            targets: statusEntry.targets,
          }
        : null,
    });
  } catch (err) {
    return Response.json(
      { error: err instanceof Error ? err.message : String(err) },
      { status: 500 },
    );
  }
}

function toKebabCase(str: string): string {
  return str
    .replace(/([a-z])([A-Z])/g, "$1-$2")
    .replace(/[\s_]+/g, "-")
    .toLowerCase();
}

export async function handleGetComponentSpec(
  ctx: ServerContext,
  name: string,
): Promise<Response> {
  try {
    const { parseSpecs } = await import("@gejustin/stitch/parser");
    const { components } = await parseSpecs(ctx.config);
    const spec = components.find((c) => c.name === name);

    if (!spec) {
      return Response.json(
        { error: `Component '${name}' not found` },
        { status: 404 },
      );
    }

    const content = await readFile(spec.sourcePath, "utf-8");
    return Response.json({ sourcePath: spec.sourcePath, content });
  } catch (err) {
    return Response.json(
      { error: err instanceof Error ? err.message : String(err) },
      { status: 500 },
    );
  }
}

export async function handleSaveComponentSpec(
  ctx: ServerContext,
  name: string,
  req: Request,
): Promise<Response> {
  try {
    const { parseSpecs } = await import("@gejustin/stitch/parser");
    const { components } = await parseSpecs(ctx.config);
    const spec = components.find((c) => c.name === name);

    if (!spec) {
      return Response.json(
        { error: `Component '${name}' not found` },
        { status: 404 },
      );
    }

    const body = (await req.json()) as { content: string };
    await writeFile(spec.sourcePath, body.content, "utf-8");
    return Response.json({ ok: true });
  } catch (err) {
    return Response.json(
      { error: err instanceof Error ? err.message : String(err) },
      { status: 500 },
    );
  }
}

export async function handleGetComponentPreview(
  ctx: ServerContext,
  name: string,
): Promise<Response> {
  try {
    const outputDir = ctx.config.targets.react.output;
    const kebab = toKebabCase(name);
    const relativePath = join("components", kebab, `${kebab}.tsx`);
    const fullPath = join(outputDir, relativePath);

    if (existsSync(fullPath)) {
      return Response.json({ compiled: true, path: relativePath });
    }

    return Response.json({ compiled: false });
  } catch (err) {
    return Response.json(
      { error: err instanceof Error ? err.message : String(err) },
      { status: 500 },
    );
  }
}
