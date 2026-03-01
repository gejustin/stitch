import { useState, useEffect, type ComponentType } from "react";

interface ComponentPreviewProps {
  name: string;
}

export function ComponentPreview({ name }: ComponentPreviewProps) {
  const [Component, setComponent] = useState<ComponentType | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    setError(null);
    setComponent(null);

    fetch(`/api/components/${name}/preview`)
      .then((r) => r.json())
      .then(async (data: { compiled: boolean }) => {
        if (!data.compiled) {
          setError("Not compiled yet. Click Compile to generate.");
          return;
        }
        const kebab = name.replace(/([a-z])([A-Z])/g, "$1-$2").toLowerCase();
        try {
          const mod = await import(
            `@hydrogen/components/${kebab}/${kebab}.tsx`
          );
          const Comp = mod[name] || mod.default;
          if (Comp) {
            setComponent(() => Comp);
          } else {
            setError(`Component "${name}" not found in module exports`);
          }
        } catch (importErr) {
          setError(
            `Import failed: ${importErr instanceof Error ? importErr.message : String(importErr)}`,
          );
        }
      })
      .catch((err) =>
        setError(err instanceof Error ? err.message : String(err)),
      )
      .finally(() => setLoading(false));
  }, [name]);

  if (loading) {
    return (
      <div
        style={{
          padding: "2rem",
          textAlign: "center",
          color: "var(--pg-text-muted)",
          fontSize: "0.8125rem",
        }}
      >
        Checking for compiled component...
      </div>
    );
  }

  if (error) {
    return (
      <div
        style={{
          padding: "1.5rem",
          textAlign: "center",
          color: "var(--pg-text-muted)",
          fontSize: "0.8125rem",
          border: "1px dashed var(--pg-border)",
          borderRadius: 8,
          background: "var(--pg-surface)",
        }}
      >
        {error}
      </div>
    );
  }

  if (!Component) return null;

  return (
    <div
      style={{
        padding: "1.5rem",
        border: "1px solid var(--pg-border)",
        borderRadius: 8,
        background: "var(--pg-surface)",
      }}
    >
      <div
        style={{
          fontSize: "0.625rem",
          fontWeight: 600,
          textTransform: "uppercase",
          letterSpacing: "0.05em",
          color: "var(--pg-text-muted)",
          marginBottom: "1rem",
        }}
      >
        Live Preview
      </div>
      <div
        style={{
          display: "flex",
          gap: "1rem",
          flexWrap: "wrap",
          alignItems: "center",
        }}
      >
        <Component />
      </div>
    </div>
  );
}
