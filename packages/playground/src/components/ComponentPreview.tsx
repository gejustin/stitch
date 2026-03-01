import { useState, useEffect, type ComponentType, type ReactNode } from "react";

interface ComponentPreviewProps {
  name: string;
}

// Vite glob — lazily discovers all compiled component .tsx files.
const componentModules = import.meta.glob<Record<string, unknown>>(
  "../../../../dist/react/components/**/*.tsx",
  { eager: false },
);

function toKebab(name: string): string {
  return name.replace(/([a-z])([A-Z])/g, "$1-$2").toLowerCase();
}

function findModule(name: string) {
  const kebab = toKebab(name);
  for (const [path, loader] of Object.entries(componentModules)) {
    if (path.endsWith(`/${kebab}/${kebab}.tsx`)) {
      return loader;
    }
  }
  return null;
}

// Sample props so components render something visible
function getSampleProps(name: string): Record<string, unknown> {
  const samples: Record<string, Record<string, unknown>> = {
    Button: { children: "Click me" },
    Kbd: { children: "Ctrl+K" },
    Badge: { children: "Status" },
    Input: { placeholder: "Type something..." },
    Divider: {},
    Alert: { children: "Something happened." },
    Tooltip: { content: "Tooltip text", children: "Hover me" },
    Checkbox: { label: "Accept terms" },
    Toggle: { label: "Dark mode" },
    Radio: { label: "Option A" },
    Select: { placeholder: "Choose..." },
    Textarea: { placeholder: "Write something..." },
    Slider: { min: 0, max: 100, defaultValue: 50 },
    Progress: { value: 65 },
    Skeleton: {},
    Avatar: { fallback: "GJ" },
    Accordion: {},
    Table: {},
    Modal: {},
    Pagination: { total: 100 },
    Breadcrumb: {},
    Toast: {},
    CodeBlock: { children: "const x = 42;" },
    EmptyState: { title: "Nothing here yet" },
    NavList: {},
    Dropdown: {},
    CommandPalette: {},
    Card: { children: "Card content" },
  };
  return samples[name] ?? { children: name };
}

export function ComponentPreview({ name }: ComponentPreviewProps) {
  const [Component, setComponent] = useState<ComponentType<
    Record<string, unknown>
  > | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    setError(null);
    setComponent(null);

    const loader = findModule(name);
    if (!loader) {
      setError("Not compiled yet. Click Compile to generate.");
      setLoading(false);
      return;
    }

    loader()
      .then((mod: Record<string, unknown>) => {
        const Comp = (mod[name] ?? mod.default) as
          | ComponentType<Record<string, unknown>>
          | undefined;
        if (Comp) {
          setComponent(() => Comp);
        } else {
          const exports = Object.keys(mod).join(", ");
          setError(`Export "${name}" not found. Available: ${exports}`);
        }
      })
      .catch((err: unknown) => {
        setError(
          `Import failed: ${err instanceof Error ? err.message : String(err)}`,
        );
      })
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
        Loading component...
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

  const sampleProps = getSampleProps(name);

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
        <Component {...sampleProps} />
      </div>
    </div>
  );
}
